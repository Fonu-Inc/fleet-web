import type { OnboardingLivenessLaunch, OnboardingLivenessStatus } from "@truckmoov/api/auth";

export const LIVENESS_SCRIPTS = {
  dojah: "https://widget.dojah.io/widget.js",
  qoreid: "https://dashboard.qoreid.com/qoreid-sdk/qoreid.js",
} as const;

export type LivenessApplicant = {
  firstName: string;
  middleName?: string | null;
  lastName: string;
  email?: string | null;
  phone?: string | null;
};

/** The widget only reports that the user finished; the verdict always comes from the server. */
export type LivenessCallbacks = {
  onFinished: () => void;
  onClosed: () => void;
  onError: (message: string) => void;
};

type DojahConnect = new (options: Record<string, unknown>) => { setup: () => void; open: () => void };
type QoreIdGlobal = { init: (config: Record<string, unknown>) => void };

declare global {
  interface Window {
    Connect?: DojahConnect;
    QoreIdSDK?: QoreIdGlobal;
  }
}

const loading = new Map<string, Promise<void>>();

function loadScript(src: string): Promise<void> {
  const existing = loading.get(src);
  if (existing)
    return existing;
  const promise = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.onload = () => resolve();
    script.onerror = () => {
      loading.delete(src);
      reject(new Error("The verification widget could not load. Check your connection and try again."));
    };
    document.body.appendChild(script);
  });
  loading.set(src, promise);
  return promise;
}

export function dojahOptions(launch: Extract<OnboardingLivenessLaunch, { provider: "dojah" }>, applicant: LivenessApplicant, callbacks: LivenessCallbacks) {
  return {
    app_id: launch.appId,
    p_key: launch.publicKey,
    type: "custom",
    reference_id: launch.referenceId,
    config: { widget_id: launch.widgetId },
    user_data: {
      first_name: applicant.firstName,
      last_name: applicant.lastName,
      email: applicant.email ?? undefined,
    },
    gov_data: launch.idType === "nin" && launch.idNumber ? { nin: launch.idNumber } : undefined,
    onSuccess: callbacks.onFinished,
    onError: () => callbacks.onError("The verification could not be completed. Try again."),
    onClose: callbacks.onClosed,
  };
}

export function qoreIdConfig(launch: Extract<OnboardingLivenessLaunch, { provider: "qoreid" }>, applicant: LivenessApplicant, callbacks: LivenessCallbacks) {
  return {
    token: launch.token,
    customerReference: launch.customerReference,
    applicantData: {
      firstname: applicant.firstName,
      middlename: applicant.middleName ?? undefined,
      lastname: applicant.lastName,
      email: applicant.email ?? undefined,
      phone: applicant.phone ?? undefined,
    },
    identityData: launch.idNumber ? { idType: launch.idType ?? "nin", idNumber: launch.idNumber } : undefined,
    submittedEventTrigger: callbacks.onFinished,
    errorEventTrigger: () => callbacks.onError("The verification could not be completed. Try again."),
    closedEventTrigger: callbacks.onClosed,
  };
}

/** Opens whichever provider the server picked for this attempt. */
export async function openLivenessWidget(launch: OnboardingLivenessLaunch, applicant: LivenessApplicant, callbacks: LivenessCallbacks): Promise<void> {
  await loadScript(LIVENESS_SCRIPTS[launch.provider]);
  if (launch.provider === "dojah") {
    if (!window.Connect)
      throw new Error("The verification widget could not load. Try again.");
    const widget = new window.Connect(dojahOptions(launch, applicant, callbacks));
    widget.setup();
    widget.open();
    return;
  }
  if (!window.QoreIdSDK)
    throw new Error("The verification widget could not load. Try again.");
  window.QoreIdSDK.init(qoreIdConfig(launch, applicant, callbacks));
}

export const LIVENESS_STATUS_LABEL: Record<OnboardingLivenessStatus["status"], string> = {
  none: "Not started",
  pending: "Checking your result…",
  passed: "Verified",
  review: "Under review",
  failed: "Not verified",
  abandoned: "Not finished",
};

/** Polls only while a result can still arrive. */
export function livenessPollInterval(status: OnboardingLivenessStatus["status"] | undefined, waiting: boolean): number | false {
  return status === "pending" && waiting ? 3000 : false;
}
