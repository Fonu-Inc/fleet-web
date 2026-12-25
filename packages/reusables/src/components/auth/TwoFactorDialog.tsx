import type { TwoFactorEnrolment } from "@truckmoov/api/auth";
import type { ServerErrorResponse } from "@truckmoov/api/lib/types";
import type { FormEvent } from "react";
import {
  useConfirmTwoFactor,
  useDisableTwoFactor,
  useEnrolTwoFactor,
  useTwoFactor,
} from "@truckmoov/api/auth";
import { Loader2 } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import { Label } from "@/components/shadcn/label";
import { CodeBoxes, EnrolmentDetails, enrolmentHint, RECOVERY_CODES_HINT, RecoveryCodes } from "./TwoFactorParts";
import { cooldownSeconds, useCooldown } from "./twoFactorUtils";

export type TwoFactorDialogMode = "enable" | "disable";

const SIX_DIGITS = /^\d{6}$/;

/**
 * Two-factor setup or removal, in every portal's settings (TRU-FE-23).
 *
 * Enable: starts enrolment on open, confirms with a 6-digit code, then shows the recovery
 * codes once. Closing before the code is confirmed leaves two-factor off.
 * Disable: asks for a current code; cancelling leaves two-factor on.
 *
 * Keep `mode` in state rather than deriving it from the status: that flips to enrolled while
 * the recovery codes are still on screen.
 */
export function TwoFactorDialog({ mode, onClose, hasPasskey = false }: {
  /** `null` = closed. */
  mode: TwoFactorDialogMode | null;
  onClose: () => void;
  /** A passkey still confirms the sign-in once the authenticator is off. */
  hasPasskey?: boolean;
}) {
  // The recovery codes are shown once: a stray click beside the window must not lose them.
  const showingCodes = useRef(false);

  return (
    <Dialog
      open={mode !== null}
      onOpenChange={(next) => {
        if (!next)
          onClose();
      }}
    >
      <DialogContent
        className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-y-auto rounded-2xl sm:max-w-md"
        onInteractOutside={event => showingCodes.current && event.preventDefault()}
      >
        <TwoFactorSteps
          mode={mode ?? "enable"}
          onClose={onClose}
          hasPasskey={hasPasskey}
          onShowingCodes={(showing) => {
            showingCodes.current = showing;
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

/** Mounted for as long as the window is on screen, so it keeps its content while fading out. */
function TwoFactorSteps({ mode: openedWith, onClose, hasPasskey, onShowingCodes }: {
  mode: TwoFactorDialogMode;
  onClose: () => void;
  hasPasskey: boolean;
  onShowingCodes: (showing: boolean) => void;
}) {
  const [mode] = useState(openedWith);
  const recoveryCodesLeft = useTwoFactor().data?.data.recoveryCodesRemaining;
  const enrol = useEnrolTwoFactor();
  const confirm = useConfirmTwoFactor();
  const disable = useDisableTwoFactor();
  const cooldown = useCooldown();
  const codeId = useId();
  const [enrolment, setEnrolment] = useState<TwoFactorEnrolment | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);
  const waiting = cooldown.secondsLeft > 0;
  const disabling = mode === "disable";
  const pending = confirm.isPending || disable.isPending;
  const enrolMutate = enrol.mutate;

  // A fresh secret each time the enable dialog opens.
  // The ref keeps it to one enrol call per open (StrictMode re-runs effects, and
  // a second secret would no longer match the QR code on screen).
  const enrolStarted = useRef(false);
  useEffect(() => {
    if (mode !== "enable" || enrolStarted.current)
      return;
    enrolStarted.current = true;
    enrolMutate(undefined, {
      onSuccess: res => setEnrolment(res.data),
      onError: (error) => {
        toast.error(error.message);
        onClose();
      },
    });
  }, [mode, enrolMutate, onClose]);

  useEffect(() => {
    onShowingCodes(recoveryCodes !== null);
  });

  function onError(error: ServerErrorResponse) {
    const wait = cooldownSeconds(error);
    if (wait !== null)
      cooldown.start(wait);
    setCodeError(wait === null ? error.message : null);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!SIX_DIGITS.test(code) || waiting || pending)
      return;
    if (disabling) {
      disable.mutate({ data: { code } }, {
        onSuccess: () => {
          toast.success("Two-factor authentication is off.");
          onClose();
        },
        onError,
      });
      return;
    }
    confirm.mutate({ data: { code } }, {
      onSuccess: (res) => {
        toast.success("Two-factor authentication is on.");
        // None when the account already has codes, from a passkey.
        if (res.data.recoveryCodes.length)
          setRecoveryCodes(res.data.recoveryCodes);
        else
          onClose();
      },
      onError,
    });
  }

  const [title, description] = recoveryCodes
    ? ["Save your recovery codes", RECOVERY_CODES_HINT]
    : disabling
      ? ["Turn off two-factor", `${hasPasskey ? "You'll confirm your sign-in with your passkey instead." : "You'll only need your password to sign in afterwards."}${recoveryCodesLeft === undefined ? "" : ` You have ${recoveryCodesLeft} recovery codes left.`}`]
      : ["Set up two-factor", enrolmentHint()];

  return (
    <>
      <DialogHeader className="text-left">
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      {recoveryCodes
        ? <RecoveryCodes codes={recoveryCodes} onDone={onClose} />
        : !disabling && !enrolment
            ? (
                <div role="status" aria-label="Loading" className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              )
            : (
                <form onSubmit={submit} className="space-y-5">
                  {enrolment && (
                    <div className="border-b pb-5">
                      <EnrolmentDetails enrolment={enrolment} />
                    </div>
                  )}
                  <div className="space-y-2">
                    <Label htmlFor={codeId}>
                      {disabling ? "Enter the 6-digit code from your authenticator app" : "Enter the 6-digit code it shows"}
                    </Label>
                    <CodeBoxes
                      id={codeId}
                      value={code}
                      disabled={waiting}
                      onChange={(value) => {
                        setCode(value);
                        setCodeError(null);
                      }}
                    />
                    {codeError && <p role="alert" className="text-sm text-destructive">{codeError}</p>}
                    {waiting && (
                      <p role="status" className="text-sm text-destructive">
                        {`Too many wrong codes. Try again in ${cooldown.secondsLeft}s.`}
                      </p>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
                    <Button
                      type="submit"
                      variant={disabling ? "destructive" : "default"}
                      disabled={!SIX_DIGITS.test(code) || waiting}
                      loading={pending}
                    >
                      {disabling ? "Turn off" : "Turn on"}
                    </Button>
                  </div>
                </form>
              )}
    </>
  );
}
