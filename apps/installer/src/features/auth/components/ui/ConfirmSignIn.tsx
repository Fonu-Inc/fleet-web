import type { TwoFactorChallenge } from "@truckmoov/api/auth";
import type { ServerErrorResponse } from "@truckmoov/api/lib/types";
import { useInstallerLoginTwoFactor } from "@truckmoov/api/auth";
import { useInstallerLoginPasskey } from "@truckmoov/api/auth/installer-passkeys";
import { TwoFactorCodeForm } from "@truckmoov/reusables/components/auth/TwoFactorCodeForm";
import {
  Fingerprint, Smartphone,
} from "lucide-react";
import {
  useEffect, useRef, useState,
} from "react";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";
import {
  canUsePasskeys, getPasskey,
} from "@/features/auth/utils/passkey";

type Step = "choose" | "authenticator" | "recovery";

type ConfirmSignInProps = {
  challenge: TwoFactorChallenge;
  /** The session is stored. */
  onSignedIn: () => Promise<void>;
  /** Back to email and password. */
  onRestart: () => void;
};

/**
 * After the password: a passkey, an authenticator code or a recovery code, whichever the account
 * has. With only a passkey the browser's window opens straight away; cancelling it, or not having
 * the passkey on this computer, leaves the choices on screen.
 */
export function ConfirmSignIn({
  challenge, onSignedIn, onRestart,
}: ConfirmSignInProps) {
  const {
    challengeToken, passkey,
  } = challenge;
  const hasPasskey = !!passkey && canUsePasskeys();
  // No `methods` from a server that has no passkeys yet: the authenticator, as before.
  const hasAuthenticator = challenge.methods?.includes("authenticator") ?? true;
  // Gone once every code is used.
  const hasRecovery = challenge.methods?.includes("recovery_code") ?? true;
  const [
    step,
    setStep,
  ] = useState<Step>(hasPasskey ? "choose" : hasAuthenticator ? "authenticator" : hasRecovery ? "recovery" : "choose");
  const [
    passkeyPending,
    setPasskeyPending,
  ] = useState(false);
  const [
    passkeyError,
    setPasskeyError,
  ] = useState<string | null>(null);
  const verifyCode = useInstallerLoginTwoFactor();
  const verifyPasskey = useInstallerLoginPasskey();

  async function confirmWithPasskey() {
    if (!passkey)
      return;
    setStep("choose");
    setPasskeyError(null);
    setPasskeyPending(true);
    try {
      const credential = await getPasskey(passkey);
      await verifyPasskey.mutateAsync({
        challengeToken, credential,
      });
      await onSignedIn();
    }
    catch (e) {
      const error = e as Partial<ServerErrorResponse>;
      if (error.code === "sign_in_expired" || error.statusCode === 404) {
        toast.error(error.statusCode === 404 ? error.message : "This sign-in has expired. Enter your password again.");
        onRestart();
        return;
      }
      setPasskeyError(error.statusCode && error.message
        ? error.message
        : "Your passkey was not used. Try again or use another way.");
    }
    finally {
      setPasskeyPending(false);
    }
  }

  // The ref keeps it to one window: StrictMode re-runs effects.
  const openedRef = useRef(false);
  useEffect(() => {
    if (openedRef.current || !hasPasskey || hasAuthenticator)
      return;
    openedRef.current = true;
    void confirmWithPasskey();
  });

  const title = step === "choose" ? "Confirm it's you" : "Two-factor verification";
  const description = step === "choose"
    ? !hasPasskey
        ? "Your password is right. Finish signing in on the computer that has your passkey."
        : hasAuthenticator
          ? "Your password is right. Choose how to finish signing in."
          : "Your password is right. Use your passkey to finish signing in."
    : !hasAuthenticator
        ? "Enter one of your recovery codes."
        : hasRecovery
          ? "Enter the code from your authenticator app, or one of your recovery codes."
          : "Enter the code from your authenticator app.";

  return (
    <>
      <div className="text-left">
        <h2 className="text-2xl font-semibold tracking-tight text-foreground">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>

      {step === "choose"
        ? (
            <div className="space-y-3">
              {hasPasskey && (
                <Button
                  className="w-full gap-2"
                  size="lg"
                  loading={passkeyPending}
                  onClick={confirmWithPasskey}
                >
                  <Fingerprint className="h-4 w-4" />
                  Use my passkey
                </Button>
              )}
              {hasAuthenticator && (
                <Button
                  variant="outline"
                  className="w-full gap-2"
                  size="lg"
                  onClick={() => setStep("authenticator")}
                >
                  <Smartphone className="h-4 w-4" />
                  Use an authenticator code
                </Button>
              )}
              {passkeyError && (
                <p
                  role="alert"
                  className="text-sm text-destructive"
                >
                  {passkeyError}
                </p>
              )}
              <div className="flex items-center justify-between gap-3 pt-1 text-xs">
                {hasRecovery
                  ? (
                      <button
                        type="button"
                        onClick={() => setStep("recovery")}
                        className="font-medium text-primary hover:underline"
                      >
                        Use a recovery code
                      </button>
                    )
                  : <span />}
                <button
                  type="button"
                  onClick={onRestart}
                  className="text-muted-foreground hover:underline"
                >
                  Start again
                </button>
              </div>
            </div>
          )
        : (
            <TwoFactorCodeForm
              key={step}
              verify={async (code) => {
                await verifyCode.mutateAsync({
                  data: {
                    challengeToken, code,
                  },
                });
                await onSignedIn();
              }}
              onRestart={onRestart}
              allowAuthenticator={hasAuthenticator}
              allowRecovery={hasRecovery}
              startWithRecovery={step === "recovery"}
            >
              {hasPasskey && (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full gap-2"
                  size="lg"
                  onClick={confirmWithPasskey}
                >
                  <Fingerprint className="h-4 w-4" />
                  Use my passkey instead
                </Button>
              )}
            </TwoFactorCodeForm>
          )}
    </>
  );
}
