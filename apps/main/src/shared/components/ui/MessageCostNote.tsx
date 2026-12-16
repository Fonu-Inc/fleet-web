import type { useMessageCost } from "@/shared/lib/messageCost";
import { Wallet } from "lucide-react";
import { Link } from "react-router";
import { Button } from "@/components/shadcn/button";
import { formatNgn } from "@/features/data-bundle/utils/dataBundle";

const CHANNEL_LABEL = {
  sms: "SMS", whatsapp: "WhatsApp message",
} as const;

/** What a send will cost, from the platform's current rate, and what the wallet holds, shown before anything goes out. */
export function MessageCostNote({
  channel, quantity = 1, query,
}: {
  channel: "sms" | "whatsapp"; quantity?: number; query: ReturnType<typeof useMessageCost>;
}) {
  const estimate = query.data;
  const what = quantity === 1 ? `This ${CHANNEL_LABEL[channel]}` : `These ${quantity} ${CHANNEL_LABEL[channel]}s`;

  if (query.isLoading)
    return <p className="text-xs text-muted-foreground">Working out the price…</p>;
  if (query.isError || !estimate) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive">
        Couldn't get the price, so nothing can be sent yet.
        <Button
          size="sm"
          variant="outline"
          onClick={() => void query.refetch()}
        >
          Retry
        </Button>
      </div>
    );
  }
  if (!estimate.available) {
    return (
      <p className="rounded-lg border border-warning/30 bg-warning/5 p-3 text-xs text-warning">
        {`${CHANNEL_LABEL[channel]} sending is switched off on the platform right now.`}
      </p>
    );
  }
  const unit = estimate.unitRateKobo != null ? formatNgn(estimate.unitRateKobo / 100) : "-";
  return (
    <div className="space-y-1 rounded-lg border border-border bg-muted/40 p-3 text-xs">
      <p className="flex items-center gap-1.5 font-medium text-foreground">
        <Wallet className="h-3.5 w-3.5 text-primary" />
        {estimate.totalKobo > 0
          ? `${what} costs ${formatNgn(estimate.totalKobo / 100)} (${unit} each)`
          : `${what} is covered by your plan's included messages`}
      </p>
      {estimate.coveredByAllowance > 0 && estimate.totalKobo > 0 && (
        <p className="text-muted-foreground">{`${estimate.coveredByAllowance} covered by your plan's included messages.`}</p>
      )}
      <p className={estimate.enoughBalance ? "text-muted-foreground" : "text-destructive"}>
        {`Wallet balance: ${formatNgn(estimate.balanceKobo / 100)}`}
        {!estimate.enoughBalance && (
          <>
            {" · not enough to send. "}
            <Link
              to="/data-bundles"
              className="underline"
            >
              Top up your wallet
            </Link>
          </>
        )}
      </p>
    </div>
  );
}
