import {
  ArrowRight, Smartphone,
} from "lucide-react";
import {
  useEffect, useState,
} from "react";
import { Button } from "@/components/shadcn/button";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import {
  InputOTP, InputOTPGroup, InputOTPSeparator, InputOTPSlot,
} from "@/components/shadcn/input-otp";
import { Label } from "@/components/shadcn/label";

const MTN_OTP_LENGTH = 6;

/** "2348031234567" -> "+234 803 *** 4567", as the design shows it. */
function maskMsisdn(msisdn: string) {
  return /^234\d{10}$/.test(msisdn) ? `+234 ${msisdn.slice(
    3,
    6,
  )} *** ${msisdn.slice(9)}` : msisdn;
}

type MtnOtpDialogProps = {
  open: boolean;
  /** 234XXXXXXXXXX; kept after closing so the text doesn't change mid-animation. */
  msisdn: string | null;
  /** When another code may be sent (ms since epoch). */
  resendAt: number;
  sending: boolean;
  signingIn: boolean;
  onResend: () => void;
  onSubmit: (code: string) => Promise<unknown>;
  onCancel: () => void;
};

/** The design's "Check your messages" step of MTN number sign-in. */
export function MtnOtpDialog(props: MtnOtpDialogProps) {
  const {
    open, msisdn, onCancel,
  } = props;
  const masked = msisdn ? maskMsisdn(msisdn) : "your MTN number";

  return (
    <Dialog
      open={open}
      onOpenChange={(open) => {
        if (!open)
          onCancel();
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="sr-only">
          <DialogTitle>Enter your OTP</DialogTitle>
          <DialogDescription>
            {`An OTP has been sent to ${masked}. Please enter the OTP to get access to the platform.`}
          </DialogDescription>
        </DialogHeader>
        {/* Keyed so a new number or a fresh code starts with empty boxes and a new countdown. */}
        <OtpStep
          key={`${msisdn}-${props.resendAt}`}
          masked={masked}
          {...props}
        />
      </DialogContent>
    </Dialog>
  );
}

function OtpStep({
  masked, resendAt, sending, signingIn, onResend, onSubmit, onCancel,
}: MtnOtpDialogProps & { masked: string }) {
  const [
    code,
    setCode,
  ] = useState("");
  const [
    now,
    setNow,
  ] = useState(() => Date.now());
  const wait = Math.max(
    0,
    Math.ceil((resendAt - now) / 1000),
  );

  useEffect(
    () => {
      const id = window.setInterval(
        () => setNow(Date.now()),
        1000,
      );
      return () => window.clearInterval(id);
    },
    [],
  );

  return (
    <form
      className="flex flex-col items-center gap-6 py-6 text-center"
      onSubmit={(e) => {
        e.preventDefault();
        if (code.length === MTN_OTP_LENGTH)
          void onSubmit(code).catch(() => setCode(""));
      }}
    >
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10">
        <Smartphone className="h-7 w-7 text-primary" />
      </div>
      <div className="max-w-sm">
        <h2 className="text-xl font-semibold tracking-tight text-foreground">Check your messages</h2>
        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
          An OTP has been sent to
          {" "}
          <span
            data-testid="otp-sent-to"
            className="font-medium text-foreground"
          >
            {masked}
          </span>
          . Please enter the OTP to get access to the platform.
        </p>
      </div>
      <div className="flex flex-col items-center gap-2">
        <Label
          htmlFor="mtnOtp"
          className="sr-only"
        >
          One-time code
        </Label>
        <InputOTP
          id="mtnOtp"
          maxLength={MTN_OTP_LENGTH}
          value={code}
          onChange={setCode}
          autoFocus
          inputMode="numeric"
          disabled={signingIn}
        >
          <InputOTPGroup>
            {[
              0,
              1,
              2,
            ].map(index => (
              <InputOTPSlot
                key={index}
                index={index}
              />
            ))}
          </InputOTPGroup>
          <InputOTPSeparator />
          <InputOTPGroup>
            {[
              3,
              4,
              5,
            ].map(index => (
              <InputOTPSlot
                key={index}
                index={index}
              />
            ))}
          </InputOTPGroup>
        </InputOTP>
      </div>
      <p className="text-sm text-muted-foreground">
        Didn't receive it?
        {" "}
        <button
          type="button"
          disabled={signingIn || sending || wait > 0}
          onClick={onResend}
          className="font-medium text-primary underline-offset-2 hover:underline disabled:cursor-not-allowed disabled:text-muted-foreground disabled:no-underline"
        >
          {wait > 0 ? `Resend in ${wait}s` : "Send a new code"}
        </button>
      </p>
      <div className="flex w-full gap-3">
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="flex-1"
          onClick={onCancel}
          disabled={signingIn}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          size="lg"
          className="flex-1"
          disabled={code.length !== MTN_OTP_LENGTH}
          loading={signingIn}
        >
          <span className="flex items-center gap-2">
            Sign In
            <ArrowRight className="h-4 w-4" />
          </span>
        </Button>
      </div>
    </form>
  );
}
