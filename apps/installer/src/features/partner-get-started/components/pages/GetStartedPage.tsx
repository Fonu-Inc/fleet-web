import type { SetupTask } from "@/features/partner-get-started/components/ui/SetupTaskList";
import { useQuery } from "@tanstack/react-query";
import { partnerKycQueryOptions } from "@truckmoov/api/auth/device-partner";
import { useEffect } from "react";
import {
  Navigate, useNavigate, useSearchParams,
} from "react-router";
import { SetupTaskList } from "@/features/partner-get-started/components/ui/SetupTaskList";
import { VerificationForm } from "@/features/partner-get-started/components/ui/VerificationForm";
import { WelcomeDialog } from "@/features/partner-get-started/components/ui/WelcomeDialog";
import { isKycDone } from "@/features/partner-get-started/utils/verification";
import { PageTitle } from "@/shared/components/layout/PageTitle";
import { useOnboardingStore } from "@/shared/stores/partnerOnboardingStore";
import { usePartnerProfileStore } from "@/shared/stores/partnerProfileStore";

/**
 * Get Started: the Verify Your Account list, or the Verification form at `?screen=verification`.
 * Verification is the only required step; the rest are optional. Retired once another page is
 * opened after verification (DashboardLayout), after which this route sends the partner home.
 * As in the design app, an unverified partner (none sent, or rejected) always sees it.
 */
export default function GetStartedPage() {
  const organizationName = usePartnerProfileStore(st => st.profile.organizationName);
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const isVerification = params.get("screen") === "verification";
  const submitted = isKycDone(useQuery(partnerKycQueryOptions()).data?.status);
  const steps = useOnboardingStore(s => s.steps);
  const retired = useOnboardingStore(s => s.retired);
  const welcomeSeen = useOnboardingStore(s => s.welcomeSeen);
  const dismissWelcome = useOnboardingStore(s => s.dismissWelcome);

  useEffect(
    () => {
      window.scrollTo(
        0,
        0,
      );
    },
    [isVerification],
  );

  const tasks: SetupTask[] = [
    {
      key: "kyc", label: "Complete Verification", description: "Set up your company profile and upload the documents that verify your company.", href: "/get-started?screen=verification", action: "Start Your KYC Verification", done: submitted,
    },
    {
      key: "stock", label: "Add stock", description: "Add the units you hold, each with its IMEI.", href: "/inventory?view=stock", action: "Add Stock", done: !!steps.stock,
    },
    {
      key: "model", label: "Add a device model", description: "Register the tracker model you supply, with its commands and setup sequence.", href: "/inventory?view=stock", action: "Add Device Model", done: !!steps.model,
    },
    {
      key: "installers", label: "Add installers", description: "Add the installers who will carry out your installation jobs.", href: "/installations?tab=installers", action: "Add Installer", done: !!steps.installers,
    },
  ];

  if ((retired && submitted) || tasks.every(t => t.done)) {
    return (
      <Navigate
        to="/"
        replace
      />
    );
  }

  return (
    <>
      <PageTitle
        title="Get Started"
        description={`Welcome, ${organizationName}. ${submitted ? "Your Device Partner portal is unlocked." : "Complete your verification to unlock your Device Partner portal."}`}
      />
      {isVerification
        ? (
            <div className="space-y-6">
              <VerificationForm onSubmitted={() => navigate("/get-started")} />
            </div>
          )
        : <SetupTaskList tasks={tasks} />}
      <WelcomeDialog
        open={!welcomeSeen}
        onDismiss={dismissWelcome}
      />
    </>
  );
}
