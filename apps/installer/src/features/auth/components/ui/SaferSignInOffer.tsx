import type { TwoFactorDialogMode } from "@truckmoov/reusables/components/auth/TwoFactorDialog";
import type { LucideIcon } from "lucide-react";
import type { SaferSignInState } from "@/features/auth/utils/saferSignInOffer";
import { TwoFactorDialog } from "@truckmoov/reusables/components/auth/TwoFactorDialog";
import {
  ChevronRight, Fingerprint, ShieldCheck, Smartphone,
} from "lucide-react";
import {
  useCallback, useState,
} from "react";
import {
  useLocation, useNavigate,
} from "react-router";
import { Button } from "@/components/shadcn/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import { useAddPasskey } from "@/features/auth/hooks/useAddPasskey";
import { canUsePasskeys } from "@/features/auth/utils/passkey";
import { hideSaferSignInOffer } from "@/features/auth/utils/saferSignInOffer";

/** Opens once after a sign-in that needed only the password (`offerSaferSignIn` in the router state). */
export function SaferSignInOffer() {
  const location = useLocation();
  const navigate = useNavigate();
  const [
    twoFactorMode,
    setTwoFactorMode,
  ] = useState<TwoFactorDialogMode | null>(null);
  const closeTwoFactor = useCallback(
    () => setTwoFactorMode(null),
    [],
  );
  const {
    addPasskey, passkeyDialog,
  } = useAddPasskey();
  const passkeys = canUsePasskeys();

  // Out of the history entry too, or a reload would bring the offer back.
  function close() {
    navigate(
      location,
      {
        replace: true, state: null,
      },
    );
  }

  function notNow() {
    hideSaferSignInOffer();
    close();
  }

  return (
    <>
      <Dialog
        open={!!(location.state as SaferSignInState)?.offerSaferSignIn}
        onOpenChange={open => !open && notNow()}
      >
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl sm:max-w-md">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/15">
            <ShieldCheck className="h-5 w-5 text-primary" />
          </div>
          <DialogHeader className="text-left">
            <DialogTitle>Make your sign-in safer</DialogTitle>
            <DialogDescription>
              {`Add a quick check after your password. It is optional${passkeys ? ", and you can add the other one later" : ""}.`}
            </DialogDescription>
          </DialogHeader>
          <div className="divide-y border-y">
            {passkeys && (
              <Choice
                icon={Fingerprint}
                title="Passkey"
                description="Your face, fingerprint or computer lock. Only on your own computer."
                onClick={() => {
                  close();
                  addPasskey();
                }}
              />
            )}
            <Choice
              icon={Smartphone}
              title="Authenticator app"
              description="A 6-digit code from your phone. Works on any computer."
              onClick={() => {
                close();
                setTwoFactorMode("enable");
              }}
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={notNow}
            >
              Not now
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <TwoFactorDialog
        mode={twoFactorMode}
        onClose={closeTwoFactor}
      />
      {passkeyDialog}
    </>
  );
}

function Choice({
  icon: Icon, title, description, onClick,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 py-4 text-left hover:bg-muted/40"
    >
      <Icon className="h-5 w-5 shrink-0" />
      <span className="flex-1">
        <span className="block text-sm font-medium">{title}</span>
        <span className="block text-xs text-muted-foreground">{description}</span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0" />
    </button>
  );
}
