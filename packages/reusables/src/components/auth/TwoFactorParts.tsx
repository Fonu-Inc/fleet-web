import type { TwoFactorEnrolment } from "@truckmoov/api/auth";
import { REGEXP_ONLY_DIGITS } from "input-otp";
import { Copy, Download, Smartphone } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";
import { Button } from "@/components/shadcn/button";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/shadcn/input-otp";
import { copyText, downloadText, isTouchDevice } from "./twoFactorUtils";

export const RECOVERY_CODES_HINT = "Each one signs you in once if you lose your authenticator. You won't see them again.";

export function enrolmentHint() {
  return isTouchDevice()
    ? "Add FleetPro to an authenticator app on this phone, such as Google Authenticator."
    : "Scan this with an authenticator app, such as Google Authenticator.";
}

/** The QR to scan, or on a phone, which can't scan its own screen, a link that opens the app. */
export function EnrolmentDetails({ enrolment }: { enrolment: TwoFactorEnrolment }) {
  const touch = isTouchDevice();
  return (
    <div className="space-y-3">
      {touch
        ? (
            <Button asChild variant="outline" className="w-full">
              <a href={enrolment.otpauthUri}>
                <Smartphone className="mr-2 h-4 w-4" />
                Open your authenticator app
              </a>
            </Button>
          )
        : (
            // White quiet zone so scanners read it in dark mode too.
            <div className="mx-auto w-fit rounded-xl border bg-white p-3">
              <QRCodeSVG value={enrolment.otpauthUri} size={168} role="img" aria-label="Two-factor setup QR code" />
            </div>
          )}
      <p className="text-center text-sm text-muted-foreground">
        {touch ? "Nothing opened? " : "Can't scan it? "}
        <button
          type="button"
          className="font-medium text-primary hover:underline"
          onClick={() => copyText(enrolment.secret, "Setup key")}
        >
          Copy the setup key
        </button>
      </p>
    </div>
  );
}

/** Six separate boxes for an authenticator code. */
export function CodeBoxes({ id, value, onChange, disabled }: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <InputOTP
      id={id}
      maxLength={6}
      pattern={REGEXP_ONLY_DIGITS}
      inputMode="numeric"
      autoComplete="one-time-code"
      // Its room for password manager icons sticks out of the dialog as a sideways scrollbar.
      pushPasswordManagerStrategy="none"
      value={value}
      onChange={onChange}
      disabled={disabled}
    >
      <InputOTPGroup className="w-full justify-between gap-2">
        {[0, 1, 2, 3, 4, 5].map(i => (
          <InputOTPSlot key={i} index={i} className="h-12 min-w-0 max-w-12 flex-1 rounded-lg border text-lg font-semibold first:rounded-l-lg last:rounded-r-lg" />
        ))}
      </InputOTPGroup>
    </InputOTP>
  );
}

/**
 * Recovery codes are shown once. "Done" stays off until they were copied or downloaded,
 * so nobody leaves the screen without a way back in. Show `RECOVERY_CODES_HINT` above them.
 */
export function RecoveryCodes({ codes, onDone, doneLabel = "Done" }: {
  codes: string[];
  onDone: () => void;
  doneLabel?: string;
}) {
  const [saved, setSaved] = useState(false);
  const text = codes.join("\n");

  return (
    <div className="space-y-3">
      <ul className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl border bg-muted/30 p-4 text-center font-mono text-sm">
        {codes.map(c => <li key={c}>{c}</li>)}
      </ul>
      <div className="grid grid-cols-2 gap-3">
        <Button
          type="button"
          variant="outline"
          className="gap-2"
          onClick={async () => setSaved(await copyText(text, "Recovery codes") || saved)}
        >
          <Copy className="h-4 w-4" />
          Copy all
        </Button>
        <Button
          type="button"
          variant="outline"
          className="gap-2"
          onClick={() => {
            downloadText("fleetpro-recovery-codes.txt", text);
            setSaved(true);
          }}
        >
          <Download className="h-4 w-4" />
          Download
        </Button>
      </div>
      <Button type="button" className="w-full" disabled={!saved} onClick={onDone}>
        {doneLabel}
      </Button>
      {saved ? null : <p className="text-center text-xs text-muted-foreground">Copy or download them to continue.</p>}
    </div>
  );
}
