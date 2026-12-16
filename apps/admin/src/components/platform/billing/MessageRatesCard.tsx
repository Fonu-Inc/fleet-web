import type { CommunicationRate } from "@truckmoov/api/auth";
import { useQuery } from "@tanstack/react-query";
import {
  getCommunicationRatesQueryOptions, useUpdateCommunicationRates,
} from "@truckmoov/api/auth";
import { MessageSquare } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
  formatIsoDate, formatNgn,
} from "@/components/platform/billing/billingFormat";
import {
  BillingCard, BillingCardBody,
} from "@/components/platform/billing/billingUi";
import { Button } from "@/components/shadcn/button";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import { Skeleton } from "@/components/shadcn/skeleton";
import { Switch } from "@/components/shadcn/switch";

const CHANNELS = [
  {
    channel: "sms", label: "SMS",
  },
  {
    channel: "whatsapp", label: "WhatsApp",
  },
] as const;

type Draft = Record<(typeof CHANNELS)[number]["channel"], {
  naira: string; enabled: boolean;
}>;

function draftFrom(rates: CommunicationRate[]): Draft {
  const of = (channel: string) => rates.find(r => r.channel === channel);
  return Object.fromEntries(CHANNELS.map(({ channel }) => [
    channel,
    {
      naira: of(channel) ? String(of(channel)!.rateKobo / 100) : "", enabled: of(channel)?.enabled ?? true,
    },
  ])) as Draft;
}

function RatesForm({ rates }: { rates: CommunicationRate[] }) {
  const update = useUpdateCommunicationRates();
  const [
    draft,
    setDraft,
  ] = useState(() => draftFrom(rates));
  const [
    error,
    setError,
  ] = useState<string | null>(null);
  const changed = CHANNELS.filter(({ channel }) => {
    const current = rates.find(r => r.channel === channel);
    return !current || String(current.rateKobo / 100) !== draft[channel].naira || current.enabled !== draft[channel].enabled;
  });

  const save = () => {
    const parsed = changed.map(({
      channel, label,
    }) => ({
      channel, label, rateKobo: Math.round(Number(draft[channel].naira) * 100), enabled: draft[channel].enabled,
    }));
    const bad = parsed.find(p => !Number.isFinite(p.rateKobo) || p.rateKobo < 1 || draft[p.channel].naira.trim() === "");
    if (bad) {
      setError(`Enter a ${bad.label} price above zero.`);
      return;
    }
    setError(null);
    update.mutate(
      {
        data: {
          rates: parsed.map(({
            channel, rateKobo, enabled,
          }) => ({
            channel, rateKobo, enabled,
          })),
        },
      },
      {
        onSuccess: () => toast.success("Message prices saved"),
        onError: err => toast.error(err.message),
      },
    );
  };

  const newest = rates.filter(r => CHANNELS.some(c => c.channel === r.channel))
    .map(r => r.effectiveFrom)
    .sort()
    .at(-1);

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {CHANNELS.map(({
          channel, label,
        }) => (
          <div
            key={channel}
            className="space-y-2"
          >
            <Label htmlFor={`rate-${channel}`}>{`${label} price per message (NGN)`}</Label>
            <Input
              id={`rate-${channel}`}
              type="number"
              min={0.01}
              step={0.01}
              className="rounded-xl"
              value={draft[channel].naira}
              onChange={(e) => {
                setError(null);
                setDraft(d => ({
                  ...d, [channel]: {
                    ...d[channel], naira: e.target.value,
                  },
                }));
              }}
            />
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <Switch
                checked={draft[channel].enabled}
                onCheckedChange={enabled => setDraft(d => ({
                  ...d, [channel]: {
                    ...d[channel], enabled,
                  },
                }))}
              />
              {draft[channel].enabled ? `${label} sending is on` : `${label} sending is off for every customer`}
            </label>
          </div>
        ))}
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs text-muted-foreground">{newest ? `Last updated ${formatIsoDate(newest)}` : "No prices set yet"}</span>
        <Button
          className="rounded-xl"
          disabled={!changed.length || update.isPending}
          onClick={save}
        >
          Save message prices
        </Button>
      </div>
    </div>
  );
}

/** What customers pay per SMS and WhatsApp message. Applies from the moment it is saved; past charges keep their price. */
export function MessageRatesCard() {
  const {
    data, isLoading, isError, refetch,
  } = useQuery(getCommunicationRatesQueryOptions());
  const rates = data?.data;
  const sentence = rates
    ? CHANNELS.map(({
        channel, label,
      }) => {
        const rate = rates.find(r => r.channel === channel);
        return rate ? `${label} ${formatNgn(rate.rateKobo / 100)}${rate.enabled ? "" : " (off)"}` : `${label} not set`;
      }).join(", ")
    : null;
  return (
    <BillingCard>
      <div className="flex flex-col p-6 pb-4 space-y-1">
        <h3 className="text-base font-semibold leading-none tracking-tight text-foreground font-display flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-primary" />
          Message Prices
        </h3>
        <p className="text-sm text-muted-foreground mt-1.5">
          {`What customers pay from their wallet for each SMS and WhatsApp message, after their plan's included messages. Customers see this price before they send.${sentence ? ` Current prices: ${sentence}.` : ""}`}
        </p>
      </div>
      <BillingCardBody>
        {isLoading && <Skeleton className="h-24 w-full rounded-xl" />}
        {isError && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm">
            <p className="font-medium text-destructive">Couldn't load the message prices</p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void refetch()}
            >
              Try again
            </Button>
          </div>
        )}
        {rates && (
          <RatesForm
            key={rates.map(r => r.id).join()}
            rates={rates}
          />
        )}
      </BillingCardBody>
    </BillingCard>
  );
}
