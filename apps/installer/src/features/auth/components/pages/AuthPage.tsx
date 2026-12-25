import type { TwoFactorChallenge } from "@truckmoov/api/auth";
import { returnPathFromState } from "@truckmoov/app-core/utils/general-utils";
import { useState } from "react";
import {
  Link, useLocation, useNavigate,
} from "react-router";
import { InstallerSignInForm } from "@/features/auth/components/forms/InstallerSignInForm";
import { ConfirmSignIn } from "@/features/auth/components/ui/ConfirmSignIn";
import { landingPath } from "@/features/auth/utils/landingPath";
import {
  signInPath, useSignInAccount,
} from "@/features/auth/utils/signInAccount";
import { useAuthStore } from "@/stores/authStore";

/** Rendered inside AuthLayout, which supplies the branding panel and mobile logo. */
export default function AuthPage() {
  // ponytail: the challenge lives in state only — a reload drops it and the installer re-enters the password, which a five-minute single-use token requires anyway.
  const [
    challenge,
    setChallenge,
  ] = useState<TwoFactorChallenge | null>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const account = useSignInAccount();

  if (challenge) {
    return (
      <div className="w-full max-w-sm space-y-6">
        <ConfirmSignIn
          challenge={challenge}
          onSignedIn={async () => {
            await useAuthStore.getState().bootstrapFromSession();
            navigate(
              await landingPath(returnPathFromState(location.state)),
              { replace: true },
            );
          }}
          onRestart={() => setChallenge(null)}
        />
      </div>
    );
  }

  return (
    <div className="w-full max-w-sm space-y-6">
      <div className="text-left">
        <h2 className="text-2xl font-semibold tracking-tight text-foreground">
          {account === "partner" ? "Device partner sign in" : "Installer sign in"}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {account === "partner" ? "Sign in to manage your devices, stock and installers." : "Sign in to manage your installation jobs."}
        </p>
      </div>

      <InstallerSignInForm onChallenge={setChallenge} />
      <p className="text-center text-sm text-muted-foreground">
        {account === "partner" ? "Installer? " : "Device partner? "}
        <Link
          to={signInPath(account === "partner" ? "installer" : "partner")}
          className="font-medium text-primary hover:underline"
        >
          Sign in here
        </Link>
      </p>
    </div>
  );
}
