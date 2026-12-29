import type {
  InstallerJobStatus, SystemInstallationJob,
} from "@truckmoov/api/auth";
import type {
  PartnerInstaller,
  PartnerModel,
  PartnerModelFeature,
  PartnerModelInput,
  PartnerUnit,
  PartnerWaitlistRow,
} from "@truckmoov/api/auth/device-partner";
import type {
  DeviceModel,
  Installation,
  Installer,
  InstallerStatus,
  JobStatus,
  ModelDraft,
  ModelSequenceStep,
  ModelStatus,
  PartnerNotice,
  StockDevice,
  StockStatus,
  WaitlistEntry,
} from "@/shared/utils/partnerDemoSeed";
import { useQuery } from "@tanstack/react-query";
import {
  PARTNER_MODEL_FEATURES,
  partnerDashboardQueryOptions,
  partnerInstallationsQueryOptions,
  partnerInstallersQueryOptions,
  partnerModelsQueryOptions,
  partnerUnitsQueryOptions,
  partnerWaitlistQueryOptions,
  useAddPartnerModelPhoto,
  useAddPartnerStock,
  useCreatePartnerModel,
  useDeletePartnerModel,
  useInvitePartnerInstaller,
  useMarkPartnerUnitFaulty,
  useReactivatePartnerInstaller,
  useSuspendPartnerInstaller,
  useUpdatePartnerModel,
} from "@truckmoov/api/auth/device-partner";
import { formatTimeInTimezone } from "@truckmoov/app-core/utils/time-utils";
import {
  capabilityLabel, capabilityValue,
} from "@/features/partner-installation/utils/installers";
import {
  dayLabel, dayValue, slotLabel, slotValue,
} from "@/shared/utils/workSchedule";

export type ActionResult = {
  ok: true; error?: undefined;
} | {
  ok: false;
  error: string;
};
/** Kept for callers written against the demo store. */
export type InstallerResult = ActionResult;

export type NewStockRow = {
  imei: string;
  modelId: string;
};

export type NewInstaller = {
  firstName: string;
  middleName: string;
  lastName: string;
  email: string;
  phone: string;
  capabilities: string[];
  workingDays: string[];
  timeSlots: string[];
};

type PartnerState = {
  models: DeviceModel[];
  stock: StockDevice[];
  installers: Installer[];
  installations: Installation[];
  waitlist: WaitlistEntry[];
  notices: PartnerNotice[];
  isLoading: boolean;
  /** Create a model, or update one. The API has no drafts: every save goes to approval. */
  saveModel: (draft: ModelDraft, options: {
    id?: string; submit: boolean;
  }) => Promise<ActionResult>;
  /** Add units of approved models. They go straight into stock. */
  addStock: (rows: NewStockRow[]) => Promise<ActionResult & {
    added: number; allocated: number;
  }>;
  deleteModel: (id: string) => Promise<ActionResult>;
  markFaulty: (imei: string, reason: string) => Promise<ActionResult>;
  /** Capabilities, working days and hours as the form shows them. */
  inviteInstaller: (invite: NewInstaller) => Promise<ActionResult>;
  updateInstaller: (id: string, patch: Partial<Installer>) => Promise<ActionResult>;
  setInstallerStatus: (id: string, status: InstallerStatus) => Promise<ActionResult>;
};

// Lookups only (model names, installer names, the related-job picker); screens with totals or paging query the API themselves.
const PAGE = {
  page: 1, limit: 100,
};
function NOT_AVAILABLE(what: string): ActionResult {
  return {
    ok: false, error: `${what} isn't available yet.`,
  };
}

const MODEL_STATUS: Record<PartnerModel["status"], ModelStatus> = {
  waiting: "Waiting for Approval",
  approved: "Approved",
  rejected: "Rejected",
};

export const UNIT_STATUS: Record<PartnerUnit["state"], StockStatus> = {
  pending: "Pending Approval",
  available: "In Stock",
  held: "Reserved",
  deployed: "With Customers",
  unavailable: "Unavailable",
  rejected: "Rejected",
};

export const JOB_STATUS: Record<InstallerJobStatus, JobStatus> = {
  unassigned: "Unassigned",
  assigned: "Offered",
  scheduled: "Scheduled",
  en_route: "On the Way",
  in_progress: "In Progress",
  overdue: "Overdue",
  issue_reported: "Issue Reported",
  completed: "Completed",
  cancelled: "Cancelled",
};

const INSTALLER_STATUS: Record<PartnerInstaller["status"], InstallerStatus> = {
  invited: "Invited",
  active: "Active",
  suspended: "Suspended",
};

/** The model form's feature labels, in the API enum's order. */
const MODEL_FEATURES = [
  "OBD",
  "Fuel Monitoring",
  "SOS",
  "Immobiliser",
  "CAN Bus",
  "Temperature Sensor",
  "Bluetooth",
];

/** Install guide has no API field of its own, so it rides in wiringNotes after this marker. */
const GUIDE_MARK = "\n\n--- Installation guide ---\n";

const featureToApi = (label: string) => PARTNER_MODEL_FEATURES[MODEL_FEATURES.indexOf(label)] as PartnerModelFeature | undefined;
const featureFromApi = (f: PartnerModelFeature) => MODEL_FEATURES[PARTNER_MODEL_FEATURES.indexOf(f)] ?? f;

/** Sequence steps travel as readable text, which is also what Platform Admin reviews. */
function stepToText(step: ModelSequenceStep, commands: ModelDraft["commands"]) {
  if (step.kind === "wait")
    return `Wait ${step.seconds} seconds`;
  if (step.kind === "command")
    return `Send command: ${commands.find(c => c.id === step.commandId)?.label ?? step.commandId}`;
  return `Installer action: ${step.instruction}`;
}

function stepFromText(text: string, i: number, commands: DeviceModel["commands"]): ModelSequenceStep {
  const id = `s${i}`;
  const wait = /^Wait (\d+) seconds$/.exec(text);
  if (wait) {
    return {
      id, kind: "wait", seconds: Number(wait[1]),
    };
  }
  const cmd = /^Send command: (.+)$/.exec(text);
  const found = cmd && commands.find(c => c.label === cmd[1]);
  if (found) {
    return {
      id, kind: "command", commandId: found.id,
    };
  }
  return {
    id, kind: "action", instruction: text.replace(
      /^Installer action: /,
      "",
    ),
  };
}

export function toDeviceModel(m: PartnerModel): DeviceModel {
  const [
    wiringNotes,
    installGuide = "",
  ] = (m.wiringNotes ?? "").split(GUIDE_MARK);
  const commands = m.commands.map((c, i) => ({
    id: `c${i}`,
    label: c.name,
    text: c.command,
    purpose: c.purpose ?? "other",
    description: c.description ?? "",
  }));
  return {
    id: m.id,
    brand: m.brand,
    manufacturer: m.manufacturer,
    model: m.model,
    deviceType: m.deviceType,
    status: MODEL_STATUS[m.status],
    features: m.features.map(featureFromApi),
    photos: [],
    wiringNotes,
    installGuide,
    smsPassword: "",
    commands,
    sequence: m.setupSequence.map((t, i) => stepFromText(
      t,
      i,
      commands,
    )),
    version: m.version,
    smsPasswordSet: m.smsPasswordSet,
    addedAt: m.createdAt,
    rejectionReason: m.rejectionReason ?? undefined,
    revisionRejectionReason: m.revisionRejectionReason ?? undefined,
    missingRequiredPurposes: m.missingRequiredPurposes,
    platformValues: m.platformValues,
    pendingRevision: m.pendingRevision
      ? {
          ...toDeviceModel({
            ...m, ...m.pendingRevision, pendingRevision: null,
          }),
          variables: [],
          smsPasswordSet: m.pendingRevision.smsPasswordSet,
        }
      : undefined,
  };
}

export function toModelInput(d: ModelDraft): PartnerModelInput {
  const notes = [
    d.wiringNotes.trim(),
    d.installGuide.trim() ? d.installGuide.trim() : "",
  ];
  return {
    brand: d.brand,
    manufacturer: d.manufacturer,
    model: d.model,
    deviceType: d.deviceType,
    features: d.features.map(featureToApi).filter((f): f is PartnerModelFeature => !!f),
    wiringNotes: notes[1] ? `${notes[0]}${GUIDE_MARK}${notes[1]}` : notes[0] || null,
    commands: d.commands.map(c => ({
      name: c.label, command: c.text, purpose: c.purpose, ...(c.description.trim() ? { description: c.description } : {}),
    })),
    setupSequence: d.sequence.map(s => stepToText(
      s,
      d.commands,
    )),
    // Blank keeps the saved password; the server never sends it back to prefill.
    ...(d.smsPassword ? { smsPassword: d.smsPassword } : {}),
  };
}

export function toStockDevice(u: PartnerUnit): StockDevice {
  return {
    imei: u.imei,
    modelId: u.model.id,
    status: UNIT_STATUS[u.state],
    faultReason: u.faultReason ?? u.rejectionReason ?? undefined,
    updatedAt: u.reviewedAt ?? u.createdAt,
    addedAt: u.createdAt,
  };
}

function toInstaller(i: PartnerInstaller): Installer {
  return {
    id: i.id,
    name: i.middleName ? `${i.firstName} ${i.middleName} ${i.lastName}` : i.fullName,
    photoUrl: i.photoUrl ?? undefined,
    email: i.email,
    phone: i.phoneNumber,
    states: i.state ? [i.state] : [],
    cities: i.city ? [i.city] : [],
    completedJobs: i.jobsCompleted,
    activeJobs: i.activeJobs,
    rating: i.averageRating,
    ratingCount: i.ratingCount,
    status: INSTALLER_STATUS[i.status],
    addedAt: i.createdAt,
    lga: "",
    serviceAreas: i.serviceAreas,
    capabilities: i.capabilities.map(capabilityLabel),
    workingDays: i.workingDays.map(dayLabel),
    timeSlots: i.timeSlots.map(slotLabel),
    maxJobs: i.maxActiveJobs,
    lastActivity: i.lastActivityAt ?? undefined,
    kycCompleted: i.kycStatus === "verified",
  };
}

function lagosTime(iso: string) {
  return formatTimeInTimezone(
    iso,
    "Africa/Lagos",
  );
}
export const modelKey = (manufacturer: string, model: string) => `${manufacturer}|${model}`.toLowerCase();

export function tenantTypeLabel(type: string | null | undefined): Installation["tenantType"] {
  if (type === "owner_operator")
    return "Owner-Operator";
  return type === "enterprise" ? "Enterprise" : "Not recorded";
}

export function toInstallation(j: SystemInstallationJob, modelIds: Map<string, string>): Installation {
  return {
    id: j.id,
    jobNumber: j.jobNumber,
    tenantType: tenantTypeLabel(j.tenantType),
    createdAt: j.createdAt,
    customer: j.customer,
    customerEmail: j.customerEmail ?? undefined,
    status: JOB_STATUS[j.status],
    installerId: j.installer?.id,
    installerName: j.installer?.fullName,
    address: [
      j.location.city,
      j.location.state,
    ].filter(Boolean).join(", "),
    state: j.location.state,
    city: j.location.city,
    siteContact: j.siteContactName,
    sitePhone: j.siteContactPhone,
    date: j.scheduledDate,
    slot: `${lagosTime(j.scheduledAt)}-${lagosTime(j.scheduledUntil)}`,
    vehicles: j.firstVehicle ? [j.firstVehicle.registrationNumber] : [],
    vehicleCount: j.vehicleCount,
    deviceCount: j.deviceCount,
    modelId: (j.firstDevice && modelIds.get(modelKey(
      j.firstDevice.manufacturer,
      j.firstDevice.model,
    ))) ?? "",
    problem: j.issueTicket ? `Issue ${j.issueTicket.displayId}` : undefined,
    startedAt: j.startedAt ?? undefined,
    completedAt: j.completedAt ?? undefined,
    attentionReason: j.attentionReason,
    canPickInstaller: j.canPickInstaller ?? false,
  };
}

export function toWaitlistEntry(w: PartnerWaitlistRow, modelIds: Map<string, string>): WaitlistEntry {
  return {
    id: w.id,
    reference: w.reference,
    customer: w.organisation,
    email: w.organisationEmail ?? "",
    modelId: modelIds.get(modelKey(
      w.manufacturer,
      w.model,
    )) ?? "",
    quantity: w.requested,
    offered: w.offered,
    paid: w.paid,
    assigned: w.assigned,
    waiting: w.waiting,
    optedOut: w.optedOut,
    status: w.status,
    position: w.position,
    joinedAt: w.joinedAt ?? "",
  };
}

/** Data URL photo from the model form → File for the upload route. */
async function dataUrlToFile(src: string, name: string) {
  const blob = await (await fetch(src)).blob();
  return new File(
    [blob],
    `${name}.${blob.type.split("/")[1] ?? "jpg"}`,
    { type: blob.type },
  );
}

const ok = (): ActionResult => ({ ok: true });
function failed(error: unknown): ActionResult {
  return {
    ok: false,
    error: (error as { message?: string })?.message ?? "Something went wrong.",
  };
}

/**
 * The partner's live data from `/auth/installer/partner/*`, shaped like the design app's store so
 * the screens stay as ported. Called like the old zustand store: `usePartnerStore(s => s.models)`.
 * Until the partner's KYC is verified these routes answer 404, so the lists stay empty.
 */
export function usePartnerStore<T>(selector: (state: PartnerState) => T): T {
  const models = useQuery(partnerModelsQueryOptions());
  const units = useQuery(partnerUnitsQueryOptions(PAGE));
  const installers = useQuery(partnerInstallersQueryOptions(PAGE));
  const installations = useQuery(partnerInstallationsQueryOptions(PAGE));
  const waitlist = useQuery(partnerWaitlistQueryOptions());
  const dashboard = useQuery(partnerDashboardQueryOptions());

  const createModel = useCreatePartnerModel();
  const updateModel = useUpdatePartnerModel();
  const addPhoto = useAddPartnerModelPhoto();
  const addStock = useAddPartnerStock();
  const removeModel = useDeletePartnerModel();
  const faulty = useMarkPartnerUnitFaulty();
  const invite = useInvitePartnerInstaller();
  const suspend = useSuspendPartnerInstaller();
  const reactivate = useReactivatePartnerInstaller();

  const modelList = (models.data?.items ?? []).map(toDeviceModel);
  const modelIds = new Map(modelList.map(m => [
    modelKey(
      m.manufacturer,
      m.model,
    ),
    m.id,
  ]));

  const state: PartnerState = {
    models: modelList,
    stock: (units.data?.items ?? []).map(toStockDevice),
    installers: (installers.data?.items ?? []).map(toInstaller),
    installations: (installations.data?.items ?? []).map(j => toInstallation(
      j,
      modelIds,
    )),
    waitlist: (waitlist.data?.requests ?? []).map(w => toWaitlistEntry(
      w,
      modelIds,
    )),
    notices: (dashboard.data?.alerts ?? []).map((a, i) => ({
      id: `alert-${i}`,
      at: a.createdAt,
      text: a.message,
      href: a.type === "waitlist" ? "/inventory?view=waitlist" : "/inventory",
    })),
    isLoading: models.isLoading || units.isLoading || installers.isLoading,

    saveModel: async (draft, { id }) => {
      try {
        const saved = id
          ? await updateModel.mutateAsync({
              id, data: toModelInput(draft),
            })
          : await createModel.mutateAsync(toModelInput(draft));
        // Photos already on the model come back as signed links, not data URLs; only new ones upload.
        for (const [
          i,
          src,
        ] of draft.photos.filter(p => p.startsWith("data:")).entries()) {
          await addPhoto.mutateAsync({
            id: saved.id, file: await dataUrlToFile(
              src,
              `photo-${i + 1}`,
            ),
          });
        }
        return ok();
      }
      catch (error) {
        return failed(error);
      }
    },
    addStock: async (rows) => {
      try {
        const { added } = await addStock.mutateAsync(rows.map(r => ({
          modelId: r.modelId, imei: r.imei,
        })));
        // The server offers new units to waitlisted requests itself; it doesn't say how many.
        return {
          ok: true, added, allocated: 0,
        };
      }
      catch (error) {
        return {
          ...(failed(error) as {
            ok: false; error: string;
          }), added: 0, allocated: 0,
        };
      }
    },
    inviteInstaller: async (n) => {
      try {
        await invite.mutateAsync({
          firstName: n.firstName,
          ...(n.middleName ? { middleName: n.middleName } : {}),
          lastName: n.lastName,
          email: n.email,
          phoneNumber: n.phone,
          capabilities: n.capabilities.map(capabilityValue),
          workingDays: n.workingDays.map(dayValue),
          timeSlots: n.timeSlots.map(slotValue),
        });
        return ok();
      }
      catch (error) {
        return failed(error);
      }
    },
    setInstallerStatus: async (id, status) => {
      try {
        if (status === "Suspended")
          await suspend.mutateAsync(id);
        else if (status === "Active")
          await reactivate.mutateAsync(id);
        else
          return NOT_AVAILABLE("Removing an installer");
        return ok();
      }
      catch (error) {
        return failed(error);
      }
    },
    // No API route for this yet (services-ts e394cb24).
    updateInstaller: async () => NOT_AVAILABLE("Editing an installer's details"),
    deleteModel: async (id) => {
      try {
        await removeModel.mutateAsync(id);
        return ok();
      }
      catch (error) {
        return failed(error);
      }
    },
    markFaulty: async (imei, reason) => {
      try {
        await faulty.mutateAsync({
          imei, reason,
        });
        return ok();
      }
      catch (error) {
        return failed(error);
      }
    },
  };

  return selector(state);
}
