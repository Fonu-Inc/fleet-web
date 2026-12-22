import type { PlatformUsageEvent } from "@truckmoov/api/auth/platform-usage";
import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  platformUsageEventQueryOptions,
  useReversePlatformUsageEvent,
} from "@truckmoov/api/auth/platform-usage";
import { Undo2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import { Label } from "@/components/shadcn/label";
import {
  Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle,
} from "@/components/shadcn/sheet";
import { Skeleton } from "@/components/shadcn/skeleton";
import { Textarea } from "@/components/shadcn/textarea";
import { EventCost } from "@/features/platform-costs/components/ui/EventCost";
import {
  formatDateTime,
  formatKobo,
  formatUnits,
  humanize,
  kindLabel,
  NONE,
  paidFromLabel,
  who,
} from "@/features/platform-costs/utils/platformCostsFormat";

function Field({
  label, children,
}: {
  label: string; children: ReactNode;
}) {
  return (
    <div className="grid grid-cols-[140px_1fr] gap-3 py-1.5 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children ?? NONE}</dd>
    </div>
  );
}

function Json({ value }: { value: Record<string, unknown> | null }) {
  if (!value || !Object.keys(value).length)
    return <>{NONE}</>;
  return (
    <pre className="whitespace-pre-wrap rounded-lg bg-muted p-2 text-xs">
      {JSON.stringify(
        value,
        null,
        2,
      )}
    </pre>
  );
}

function EventFields({ event: e }: { event: PlatformUsageEvent }) {
  return (
    <dl className="divide-y divide-border/60">
      <Field label="Occurred">{formatDateTime(e.occurredAt)}</Field>
      <Field label="Recorded">{formatDateTime(e.recordedAt)}</Field>
      <Field label="Kind">{kindLabel(e.kind)}</Field>
      <Field label="Provider">{e.provider}</Field>
      <Field label="Tenant">{e.tenantName ?? e.tenantId ?? "Platform"}</Field>
      <Field label="Licence period">{e.licencePeriodId}</Field>
      <Field label="Actor">{who(e)}</Field>
      <Field label="Reason">{humanize(e.reasonCode)}</Field>
      <Field label="Linked record">{e.linkedType ? `${e.linkedType} · ${e.linkedId ?? NONE}` : NONE}</Field>
      <Field label="Units">
        {formatUnits(
          e.units,
          e.unitName,
        )}
      </Field>
      <Field label="Paid from">{paidFromLabel(e.paidFrom)}</Field>
      <Field label="Tenant billed">{formatKobo(e.billedAmountKobo)}</Field>
      <Field label="Cost"><EventCost event={e} /></Field>
      <Field label="Outcome">{humanize(e.outcome)}</Field>
      <Field label="Retry">{e.isRetry ? "Yes" : "No"}</Field>
      <Field label="Provider reference">{e.providerReference}</Field>
      <Field label="Source id">{e.sourceId}</Field>
      <Field label="Reverses event">{e.reversesEventId}</Field>
      <Field label="Wallet entry id">{e.walletLedgerEntryId}</Field>
      <Field label="Event id">{e.id}</Field>
      <Field label="Details"><Json value={e.details} /></Field>
    </dl>
  );
}

function Section({
  title, children,
}: {
  title: string; children: ReactNode;
}) {
  return (
    <section className="space-y-2">
      <h4 className="text-sm font-semibold">{title}</h4>
      {children}
    </section>
  );
}

function ReverseDialog({
  eventId, open, onOpenChange,
}: {
  eventId: string; open: boolean; onOpenChange: (open: boolean) => void;
}) {
  const [
    reason,
    setReason,
  ] = useState("");
  const reverse = useReversePlatformUsageEvent();
  const submit = () => reverse.mutate(
    {
      id: eventId, reason: reason.trim(),
    },
    {
      onSuccess: () => {
        toast.success("Row reversed");
        setReason("");
        onOpenChange(false);
      },
      onError: error => toast.error(error.message),
    },
  );

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reverse this row</DialogTitle>
          <DialogDescription>The log is append-only: this writes a reversing row that cancels this one in the totals.</DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label
            htmlFor="pc-reverse-reason"
            required
          >
            Reason
          </Label>
          <Textarea
            id="pc-reverse-reason"
            value={reason}
            onChange={e => setReason(e.target.value)}
            placeholder="Why is this row wrong?"
          />
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            disabled={!reason.trim() || reverse.isPending}
            onClick={submit}
          >
            {reverse.isPending ? "Reversing…" : "Reverse"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function EventDetailSheet({
  eventId, canManage, onClose, onOpenEvent,
}: {
  eventId: string | null; canManage: boolean; onClose: () => void; onOpenEvent: (id: string) => void;
}) {
  const query = useQuery(platformUsageEventQueryOptions(eventId ?? ""));
  const [
    reversing,
    setReversing,
  ] = useState(false);
  const detail = query.data;
  const event = detail?.event;
  const canReverse = canManage && !!event && !event.reversesEventId && !detail?.reversals.length;

  return (
    <Sheet
      open={!!eventId}
      onOpenChange={open => !open && onClose()}
    >
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>{event ? `${kindLabel(event.kind)} · ${event.provider}` : "Usage event"}</SheetTitle>
          <SheetDescription>{event ? formatDateTime(event.occurredAt) : " "}</SheetDescription>
        </SheetHeader>

        {query.isLoading && (
          <div className="mt-6 space-y-2">
            {Array.from(
              { length: 8 },
              (_, i) => (
                <Skeleton
                  key={i}
                  className="h-6 w-full"
                />
              ),
            )}
          </div>
        )}
        {query.isError && (
          <div className="mt-6 space-y-3 text-sm">
            <p className="text-destructive">{query.error.message || "Couldn't load this event."}</p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void query.refetch()}
            >
              Retry
            </Button>
          </div>
        )}

        {detail && event && (
          <div className="mt-6 space-y-6">
            {canReverse && (
              <Button
                variant="outline"
                onClick={() => setReversing(true)}
              >
                <Undo2 className="mr-2 h-4 w-4" />
                Reverse
              </Button>
            )}
            <EventFields event={event} />

            <Section title="Reversals">
              {detail.reversals.length
                ? (
                    <ul className="space-y-2">
                      {detail.reversals.map(r => (
                        <li key={r.id}>
                          <button
                            type="button"
                            className="text-left text-sm text-primary underline-offset-2 hover:underline"
                            onClick={() => onOpenEvent(r.id)}
                          >
                            {formatDateTime(r.recordedAt)}
                            {" · "}
                            {formatUnits(
                              r.units,
                              r.unitName,
                            )}
                            {` · ${who(r)}`}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )
                : <p className="text-sm text-muted-foreground">Not reversed.</p>}
            </Section>

            <Section title="Wallet ledger entry">
              {detail.walletLedgerEntry
                ? (
                    <dl className="divide-y divide-border/60">
                      <Field label="Amount">{formatKobo(detail.walletLedgerEntry.amountKobo)}</Field>
                      <Field label="Direction">{humanize(detail.walletLedgerEntry.direction)}</Field>
                      <Field label="Category">{humanize(detail.walletLedgerEntry.category)}</Field>
                      <Field label="Reason">{detail.walletLedgerEntry.reason}</Field>
                      <Field label="Created">{formatDateTime(detail.walletLedgerEntry.createdAt)}</Field>
                      <Field label="Entry id">{detail.walletLedgerEntry.id}</Field>
                    </dl>
                  )
                : <p className="text-sm text-muted-foreground">No wallet charge for this row.</p>}
            </Section>
          </div>
        )}

        {event && (
          <ReverseDialog
            eventId={event.id}
            open={reversing}
            onOpenChange={setReversing}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}
