import type { SystemDeviceConnection } from "@truckmoov/api/auth";
import { useQuery } from "@tanstack/react-query";
import {
  getSystemDeviceConnectionQueryOptions, useClearSystemDeviceCarrierBlock,
} from "@truckmoov/api/auth";
import { formatDayMonthYearTimeInTimezone } from "@truckmoov/app-core/utils/time-utils";
import { useState } from "react";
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

const CARRIER_LABEL: Record<NonNullable<SystemDeviceConnection["carrier"]>, string> = {
  mtn: "MTN",
  other: "Other network",
  unknown: "Unknown",
};

function carrierText(c: SystemDeviceConnection) {
  const label = c.carrier ? CARRIER_LABEL[c.carrier] : "-";
  return c.mcc != null && c.mnc != null ? `${label} (${c.mcc}-${c.mnc})` : label;
}

function portText(c: SystemDeviceConnection) {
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
  const c = query.data?.data;
  const at = (value: string | null) => (value ? formatDayMonthYearTimeInTimezone(
    value,
    timezone,
  ) : "-");

  if (query.isLoading)
    return <Skeleton className="h-16 w-full" />;
  if (query.isError || !c) {
    return (
      <p className="text-sm text-muted-foreground">
        {query.error?.statusCode === 404 ? "This tracker has not connected yet." : "The connection could not be loaded."}
      </p>
    );
  }

  const blocked = !!c.carrierBlockedAt;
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
          {`Blocked ${at(c.carrierBlockedAt)}`}
          {c.carrierBlockReason ? `: ${c.carrierBlockReason}` : ""}
        </p>
      )}
      <dl className="grid gap-3 sm:grid-cols-3">
        <Field
          label="SIM network"
          value={carrierText(c)}
        />
        <Field
          label="Port"
          value={portText(c)}
        />
        <Field
          label="Last connected"
          value={at(c.at)}
        />
        <Field
          label="Moved to permanent port"
          value={c.movedAt ? at(c.movedAt) : "Not yet"}
        />
        <Field
          label="Move attempts"
          value={String(c.moveAttempts)}
        />
      </dl>
      <AlertDialog
        open={confirming}
        onOpenChange={setConfirming}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Clear the carrier block?</AlertDialogTitle>
            <AlertDialogDescription>
              {`Tracker ${imei} will be allowed to connect again. If it still uses a SIM that is not a FleetPro MTN SIM, it is blocked again on its next connection.`}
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
