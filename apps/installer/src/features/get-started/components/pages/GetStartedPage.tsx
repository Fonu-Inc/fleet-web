import type { SetupTask } from "@/features/get-started/components/ui/SetupTaskList";
import { useInstallerProfile } from "@truckmoov/api/auth";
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
  const submitted = useOnboardingStore(s => !!s.verificationSubmittedAt);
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
      key: "kyc", label: "Complete Verification", description: "Set up your profile, tell us where and when you work, and add a form of identification.", href: "/get-started?screen=verification", action: "Start Your KYC Verification", done: submitted,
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
        description={`Welcome, ${personal?.firstName || "Installer"}. Complete your verification to unlock your Installer portal.`}
      />
      {isVerification
        ? (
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
          )
        : <SetupTaskList tasks={tasks} />}
      <WelcomeDialog
        open={!welcomeSeen}
        onDismiss={dismissWelcome}
      />
    </>
  );
}
