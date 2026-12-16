import type { ReactNode } from "react";
import { StatusScreen } from "@truckmoov/reusables/components/pages/StatusScreen";
import {
  useLocation, useNavigate,
} from "react-router";
import { Button } from "@/components/shadcn/button";
import { PayLicenceButton } from "@/features/billing/components/ui/PayLicenceDialog";
import { usePausedAccount } from "@/features/billing/hooks/usePausedAccount";
import { formatLongDate } from "@/features/billing/utils/billingHelpers";

// Where a paused customer can still go: billing to pay, the wallet to fund, and sign-in pages.
const OPEN_WHILE_PAUSED = [
  "/subscription",
  "/data-bundles",
  "/auth",
];

// A never-paid account pays its licence on its own, or with its first device request.
const OPEN_BEFORE_FIRST_PAYMENT = [
  ...OPEN_WHILE_PAUSED,
  "/devices/requests",
  "/stock-offer",
];

export function PausedGate({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const {
    paused, unpaidSince, awaitingFirstPayment,
  } = usePausedAccount();
  const open = (prefixes: string[]) => prefixes.some(prefix => pathname.startsWith(prefix));

  if (awaitingFirstPayment && !open(OPEN_BEFORE_FIRST_PAYMENT)) {
    return (
      <StatusScreen
        code="402"
        eyebrow="Subscription · Payment due"
        title="Activate your account with your first payment"
        description="Your account has no paid subscription yet. Pay your licence to switch everything on, or request your devices and pay the offer, which covers your licence and installation."
        tone="primary"
      >
        <div className="flex flex-wrap gap-3">
          <PayLicenceButton />
          <Button
            variant="outline"
            onClick={() => navigate("/devices/requests")}
          >
            Request devices
          </Button>
        </div>
      </StatusScreen>
    );
  }
  if (!paused || open(OPEN_WHILE_PAUSED))
    return <>{children}</>;

  return (
    <StatusScreen
      code="402"
      eyebrow="Account paused · Payment due"
      title="Your account is paused until you pay"
      description="Your subscription was not renewed, so tracking, vehicles, tracking links and every screen are paused. Pay the renewal invoice or fund your wallet and everything comes back automatically."
      tone="primary"
      detail={unpaidSince
        ? {
            label: "Unpaid since",
            value: formatLongDate(unpaidSince),
          }
        : undefined}
    >
      <div className="flex flex-wrap gap-3">
        <Button onClick={() => navigate("/subscription/invoices")}>Pay now</Button>
        <Button
          variant="outline"
          onClick={() => navigate("/data-bundles")}
        >
          Fund wallet
        </Button>
      </div>
    </StatusScreen>
  );
}
