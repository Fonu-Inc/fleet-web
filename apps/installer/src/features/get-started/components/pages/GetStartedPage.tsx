import type { SetupTask } from "@/features/get-started/components/ui/SetupTaskList";
import { useQuery } from "@tanstack/react-query";
import { useInstallerProfile } from "@truckmoov/api/auth";
import { installerGetStartedQueryOptions } from "@truckmoov/api/auth/installer-kyc";
import { useEffect } from "react";
import {
  Navigate, useNavigate, useSearchParams,
} from "react-router";
import { QueryState } from "@/components/QueryState";
import { Skeleton } from "@/components/shadcn/skeleton";
import { SetupTaskList } from "@/features/get-started/components/ui/SetupTaskList";
import { VerificationForm } from "@/features/get-started/components/ui/VerificationForm";
import { WelcomeDialog } from "@/features/get-started/components/ui/WelcomeDialog";
import { PageTitle } from "@/shared/components/layout/PageTitle";
import { useOnboardingStore } from "@/shared/stores/onboardingStore";
import { isKycDone } from "@/shared/utils/kyc";

/**
 * Get Started: the Verify Your Account list, or the Verification form at `?screen=verification`.
 * Verification is the only required step; the rest are optional. Retired once another page is
 * opened after verification (DashboardLayout), after which this route sends the installer home.
 */
export default function GetStartedPage() {
  const profile = useInstallerProfile();
  const personal = profile.data?.data.personal;
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const isVerification = params.get("screen") === "verification";
  const getStarted = useQuery(installerGetStartedQueryOptions());
  const submittedAt = getStarted.data?.kyc.submittedAt ?? null;
  const kycStatus = getStarted.data?.kyc.status;
  const storedSubmittedAt = useOnboardingStore(s => s.verificationSubmittedAt);
  const steps = useOnboardingStore(s => s.steps);
  const retired = useOnboardingStore(s => s.retired);
  const welcomeSeen = useOnboardingStore(s => s.welcomeSeen);
  const dismissWelcome = useOnboardingStore(s => s.dismissWelcome);

  // DashboardLayout retires Get Started from the store's flag, so mirror the server's answer into it.
  useEffect(
    () => {
      if (submittedAt && !storedSubmittedAt)
        useOnboardingStore.setState({ verificationSubmittedAt: submittedAt });
    },
    [
      submittedAt,
      storedSubmittedAt,
    ],
  );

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
      key: "kyc", label: "Complete Verification", description: "Set up your profile, tell us where and when you work, and add a form of identification.", href: "/get-started?screen=verification", action: "Start Your KYC Verification", done: kycStatus ? isKycDone(kycStatus) : !!submittedAt, rejected: kycStatus === "rejected",
    },
    {
      key: "work", label: "Set Your Work Preferences", description: "Set your availability and working hours so the system schedules jobs that suit you.", href: "/settings?tab=work", action: "Set Preferences", done: !!steps.work,
    },
    {
      key: "offers", label: "Review Your Installations", description: "See the installation offers sent to you and accept the ones you can handle.", href: "/jobs?tab=offers", action: "View Installations", done: !!steps.offers,
    },
    {
      key: "notifications", label: "Choose Your Notifications", description: "Choose how you are told about new installation offers, schedule changes and reminders.", href: "/settings?tab=notifications", action: "Set Notifications", done: !!steps.notifications,
    },
  ];

  if (getStarted.isLoading)
    return <Skeleton className="h-96 w-full rounded-2xl" />;

  if (retired || tasks.every(t => t.done)) {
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
        description={`Welcome, ${personal?.firstName || "Installer"}. ${submittedAt ? "Your Installer portal is unlocked." : "Complete your verification to unlock your Installer portal."}`}
      />
      {isVerification
        ? (
            <div className="space-y-6">
              <QueryState
                query={profile}
                errorMessage="Unable to load your profile."
                skeleton={<Skeleton className="h-96 w-full rounded-2xl" />}
              >
                {personal && (
                  <VerificationForm
                    personal={personal}
                    onSubmitted={() => navigate("/get-started")}
                  />
                )}
              </QueryState>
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
