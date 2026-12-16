import type { ReactNode } from "react";
import { StatusScreen } from "@truckmoov/reusables/components/pages/StatusScreen";
import {
  useLocation, useNavigate,
} from "react-router";
import { Button } from "@/components/shadcn/button";
import { usePausedAccount } from "@/features/billing/hooks/usePausedAccount";
import { formatLongDate } from "@/features/billing/utils/billingHelpers";

// Where a paused customer can still go: billing to pay, the wallet to fund, and sign-in pages.
const OPEN_WHILE_PAUSED = [
  "/subscription",
  "/data-bundles",
  "/auth",
];

export function PausedGate({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const {
    paused, unpaidSince,
  } = usePausedAccount();

  if (!paused || OPEN_WHILE_PAUSED.some(prefix => pathname.startsWith(prefix)))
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
