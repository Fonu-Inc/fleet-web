import type {
  SystemDeviceConnection, SystemDeviceQueryPurpose, SystemDeviceQueryResult,
} from "@truckmoov/api/auth";
import { useQuery } from "@tanstack/react-query";
import {
  getSystemDeviceConnectionQueryOptions, useClearSystemDeviceCarrierBlock, useQuerySystemDevice, useSystemDeviceReplies,
} from "@truckmoov/api/auth";
import { formatDayMonthYearTimeInTimezone } from "@truckmoov/app-core/utils/time-utils";
import {
  useEffect, useState,
} from "react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/shadcn/alert-dialog";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { Skeleton } from "@/components/shadcn/skeleton";
import { usePreferences } from "@/contexts/PreferencesContext";
import {
  noReplyText, queryOutcome, replyWindowOpen,
} from "@/features/installers/utils/deviceQuery";

const CARRIER_LABEL: Record<NonNullable<NonNullable<SystemDeviceConnection["carrier"]>["carrier"]>, string> = {
  mtn: "MTN",
  other: "Other network",
  unknown: "Unknown",
};

type Data = SystemDeviceConnection;

function carrierText(c: Data["carrier"]) {
  if (!c?.carrier)
    return "-";
  const label = CARRIER_LABEL[c.carrier];
  return c.detail ? `${label} (${c.detail})` : label;
}

function portText(c: NonNullable<Data["connection"]>) {
  if (c.port == null)
    return "-";
  if (c.onPermanentPort == null)
    return String(c.port);
  return `${c.port} (${c.onPermanentPort ? "permanent" : "enrolment"})`;
}

/** A tracker's latest connection and SIM network, with the carrier block and its Clear block. Fonu staff only. */
export function DeviceConnectionCard({ imei }: { imei: string }) {
  const { timezone } = usePreferences();
  const query = useQuery(getSystemDeviceConnectionQueryOptions(imei));
  const clear = useClearSystemDeviceCarrierBlock();
  const [
    confirming,
    setConfirming,
  ] = useState(false);
  const data = query.data?.data;
  const at = (value: string | null) => (value ? formatDayMonthYearTimeInTimezone(
    value,
    timezone,
  ) : "-");

  if (query.isLoading)
    return <Skeleton className="h-16 w-full" />;
  if (query.isError || !data)
    return <p className="text-sm text-muted-foreground">The connection could not be loaded.</p>;

  const {
    connection, move, carrier,
  } = data;
  const blocked = !!carrier?.blocked;
  return (
    <div
      className="space-y-2 rounded-md bg-muted/40 p-3 text-sm"
      data-testid={`device-connection-${imei}`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-muted-foreground">Connection</span>
        <Badge variant={blocked ? "destructive" : "outline"}>{blocked ? "Carrier blocked" : "Not blocked"}</Badge>
        {blocked && (
          <Button
            size="sm"
            variant="outline"
            className="ml-auto"
            onClick={() => setConfirming(true)}
          >
            Clear block
          </Button>
        )}
      </div>
      {blocked && (
        <p className="text-destructive">
          {`Blocked ${at(carrier?.blockedAt ?? null)}`}
          {carrier?.reason ? `: ${carrier.reason}` : ""}
        </p>
      )}
      {!blocked && carrier?.clearedAt && <p className="text-xs text-muted-foreground">{`Block cleared ${at(carrier.clearedAt)}`}</p>}
      {connection
        ? (
            <dl className="grid gap-3 sm:grid-cols-3">
              <Field
                label="SIM network"
                value={carrierText(carrier)}
              />
              <Field
                label="Port"
                value={portText(connection)}
              />
              <Field
                label="Last connected"
                value={at(connection.at)}
              />
              <Field
                label="Moved to permanent port"
                value={move?.movedAt ? at(move.movedAt) : "Not yet"}
              />
              <Field
                label="Move attempts"
                value={String(move?.attempts ?? 0)}
              />
              {move?.error && (
                <Field
                  label="Last move error"
                  value={move.error}
                />
              )}
            </dl>
          )
        : (
            <>
              <p className="text-muted-foreground">No port report from the tracker proxy yet.</p>
              {carrier?.carrier && (
                <dl className="grid gap-3 sm:grid-cols-3">
                  <Field
                    label="SIM network"
                    value={carrierText(carrier)}
                  />
                </dl>
              )}
            </>
          )}
      <AskDevice
        imei={imei}
        at={at}
      />
      <AlertDialog
        open={confirming}
        onOpenChange={setConfirming}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Clear the carrier block?</AlertDialogTitle>
            <AlertDialogDescription>
              The tracker is marked as allowed. It is blocked again only if a different network or SIM is seen.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={clear.isPending}
              onClick={() => clear.mutate(
                { imei },
                {
                  onSuccess: () => toast.success("Carrier block cleared"),
                  onError: error => toast.error(error.message),
                },
              )}
            >
              Clear block
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

const QUERIES: [SystemDeviceQueryPurpose, string][] = [
  [
    "settings_read",
    "Read settings",
  ],
  [
    "location",
    "Get location",
  ],
];

/** Sends a settings or location query over data, then watches for the tracker's reply for 3 minutes. */
function AskDevice({
  imei, at,
}: {
  imei: string; at: (value: string | null) => string;
}) {
  const ask = useQuerySystemDevice();
  const [
    result,
    setResult,
  ] = useState<SystemDeviceQueryResult | null>(null);
  const [
    error,
    setError,
  ] = useState<string | null>(null);
  const [
    now,
    setNow,
  ] = useState(() => Date.now());
  const sentAt = result?.sentAt ?? null;
  const waiting = replyWindowOpen(
    sentAt,
    now,
  );
  const replies = useSystemDeviceReplies(
    imei,
    sentAt,
    waiting,
  );
  const list = replies.data?.data.replies ?? [];

  useEffect(
    () => {
      if (!sentAt)
        return;
      const timer = setInterval(
        () => setNow(Date.now()),
        5000,
      );
      return () => clearInterval(timer);
    },
    [sentAt],
  );

  const running = ask.isPending || (waiting && !list.length);
  const send = (purpose: SystemDeviceQueryPurpose) => {
    setError(null);
    setResult(null);
    ask.mutate(
      {
        imei, purpose,
      },
      {
        onSuccess: (res) => {
          setNow(Date.now());
          setResult(res.data);
        },
        onError: e => setError(e.message),
      },
    );
  };

  return (
    <div
      className="space-y-2 border-t pt-2"
      data-testid={`ask-device-${imei}`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-muted-foreground">Ask the device</span>
        {QUERIES.map(([
          purpose,
          label,
        ]) => (
          <Button
            key={purpose}
            size="sm"
            variant="outline"
            disabled={running}
            loading={ask.isPending && ask.variables?.purpose === purpose}
            onClick={() => send(purpose)}
          >
            {label}
          </Button>
        ))}
      </div>
      {error && <p className="text-destructive">{error}</p>}
      {result && (
        <div className="space-y-1">
          <p className={result.sent || result.queued ? "" : "text-destructive"}>
            {queryOutcome(result)}
            {result.command && <code className="ml-2 break-all rounded bg-muted px-1.5 py-0.5 font-mono text-xs">{result.command}</code>}
          </p>
          {sentAt && (list.length
            ? (
                <ul className="space-y-1">
                  {list.map(r => (
                    <li key={`${r.at}|${r.text}`}>
                      <span className="text-xs text-muted-foreground">{at(r.at)}</span>
                      <code className="block break-all rounded bg-muted p-2 font-mono text-xs">{r.text}</code>
                    </li>
                  ))}
                </ul>
              )
            : (
                <p className="text-muted-foreground">
                  {noReplyText(
                    sentAt,
                    now,
                  )}
                </p>
              ))}
        </div>
      )}
    </div>
  );
}

function Field({
  label, value,
}: {
  label: string; value: string;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 break-words font-medium">{value}</dd>
    </div>
  );
}
