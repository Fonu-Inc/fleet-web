import type {
  SystemDeviceCheck, SystemDeviceCommandSend,
} from "@truckmoov/api/auth";
import { useQuery } from "@tanstack/react-query";
import { getSystemInstallationDeviceCommandsQueryOptions } from "@truckmoov/api/auth";
import { formatDayMonthYearTimeInTimezone } from "@truckmoov/app-core/utils/time-utils";
import { Badge } from "@/components/shadcn/badge";
import { Skeleton } from "@/components/shadcn/skeleton";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/shadcn/table";
import { usePreferences } from "@/contexts/PreferencesContext";
import { DeviceConnectionCard } from "@/features/installers/components/ui/DeviceConnectionCard";

const VIA_LABEL: Record<SystemDeviceCommandSend["via"], string> = {
  gprs: "GPRS",
  installer_phone: "Installer's phone",
  sms: "SMS",
};

const STATUS_LABEL: Record<SystemDeviceCommandSend["status"], string> = {
  awaiting_reply: "Awaiting reply",
  replied: "Replied",
  no_reply: "No reply",
  opened_on_phone: "Opened on phone",
  failed: "Failed",
  sent: "Sent",
};

const CHECK_LABEL: Record<SystemDeviceCheck["status"], string> = {
  running: "Running",
  passed: "Passed",
  failed: "Failed",
  skipped: "Skipped",
};

const yesNo = (value: boolean | null) => (value === null ? "-" : value ? "Yes" : "No");
const endpoint = (host: string | null, port: number | null) => (host || port ? `${host ?? "-"}:${port ?? "-"}` : "-");

/** Every command sent to each unit and its latest device check, in full. Fonu staff only. */
export function InstallationDeviceCommands({ orderId }: { orderId: string }) {
  const { timezone } = usePreferences();
  const query = useQuery(getSystemInstallationDeviceCommandsQueryOptions(orderId));
  const units = query.data?.data.units ?? [];
  const at = (value: string | null) => (value ? formatDayMonthYearTimeInTimezone(
    value,
    timezone,
  ) : "-");

  return (
    <section className="space-y-3 border-b pb-4">
      <h3 className="text-base font-semibold">Device Commands</h3>
      {query.isLoading
        ? <Skeleton className="h-24 w-full" />
        : query.isError
          ? <p className="text-sm text-destructive">The device commands could not be loaded.</p>
          : units.length === 0
            ? <p className="text-sm text-muted-foreground">No units are recorded for this booking.</p>
            : units.map(unit => (
                <div
                  key={unit.index}
                  className="space-y-3 rounded-lg border p-3"
                >
                  <p className="text-sm font-medium">
                    {`Unit ${unit.index}`}
                    {unit.manufacturer || unit.model ? ` · ${[
                      unit.manufacturer,
                      unit.model,
                    ].filter(Boolean).join(" ")}` : ""}
                    {unit.imei && <span className="ml-2 font-mono text-xs text-muted-foreground">{unit.imei}</span>}
                  </p>
                  {unit.imei && <DeviceConnectionCard imei={unit.imei} />}
                  {unit.check
                    ? (
                        <div className="space-y-2 text-sm">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-muted-foreground">Latest check</span>
                            <Badge variant={unit.check.status === "passed" ? "default" : unit.check.status === "failed" ? "destructive" : "outline"}>
                              {CHECK_LABEL[unit.check.status]}
                            </Badge>
                            {unit.check.corrected && <Badge variant="outline">Corrected by the platform</Badge>}
                            <span className="text-xs text-muted-foreground">{at(unit.check.finishedAt ?? unit.check.startedAt)}</span>
                          </div>
                          {unit.check.reason && <p>{unit.check.reason}</p>}
                          <dl className="grid gap-3 sm:grid-cols-3">
                            <Field
                              label="Online"
                              value={yesNo(unit.check.online)}
                            />
                            <Field
                              label="GPS fix"
                              value={yesNo(unit.check.gpsFix)}
                            />
                            <Field
                              label="GPRS"
                              value={unit.check.readBack?.gprsOn == null ? "-" : unit.check.readBack.gprsOn ? "On" : "Off"}
                            />
                            <Field
                              label="Expected server"
                              value={endpoint(
                                unit.check.expected?.host ?? null,
                                unit.check.expected?.port ?? null,
                              )}
                              mono
                            />
                            <Field
                              label="Device server"
                              value={endpoint(
                                unit.check.readBack?.host ?? null,
                                unit.check.readBack?.port ?? null,
                              )}
                              mono
                            />
                            <Field
                              label="APN (expected / device)"
                              value={`${unit.check.expected?.apn ?? "-"} / ${unit.check.readBack?.apn ?? "-"}`}
                              mono
                            />
                          </dl>
                          {unit.check.mismatches.length > 0 && (
                            <ul className="space-y-1 text-destructive">
                              {unit.check.mismatches.map(m => (
                                <li key={m.field}>{`Wrong ${m.field}: device has ${m.actual ?? "nothing"}, expected ${m.expected}`}</li>
                              ))}
                            </ul>
                          )}
                          {unit.check.gprssetReply && (
                            <Raw
                              label="GPRSSET# reply"
                              text={unit.check.gprssetReply}
                            />
                          )}
                          {unit.check.paramReply && (
                            <Raw
                              label="PARAM# reply"
                              text={unit.check.paramReply}
                            />
                          )}
                        </div>
                      )
                    : <p className="text-sm text-muted-foreground">No device check has run on this unit.</p>}
                  {unit.sends.length === 0
                    ? <p className="text-sm text-muted-foreground">No commands have been sent to this unit.</p>
                    : (
                        <div className="overflow-x-auto rounded-lg border">
                          <Table>
                            <TableHeader>
                              <TableRow>
                                <TableHead>Sent</TableHead>
                                <TableHead>Command</TableHead>
                                <TableHead>Via</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead>Reply</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {unit.sends.map(send => (
                                <TableRow key={send.id}>
                                  <TableCell className="whitespace-nowrap text-xs">
                                    {at(send.sentAt)}
                                    <span className="block text-muted-foreground">{send.sentBy ? "Installer" : "Platform"}</span>
                                  </TableCell>
                                  <TableCell className="break-all font-mono text-xs">{send.command}</TableCell>
                                  <TableCell className="text-xs">{VIA_LABEL[send.via]}</TableCell>
                                  <TableCell className="text-xs">
                                    {STATUS_LABEL[send.status]}
                                    {send.error && <span className="block text-muted-foreground">{send.error}</span>}
                                  </TableCell>
                                  <TableCell className="break-all font-mono text-xs">
                                    {send.reply ?? "-"}
                                    {send.replyAt && <span className="block font-sans text-muted-foreground">{at(send.replyAt)}</span>}
                                  </TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </div>
                      )}
                </div>
              ))}
    </section>
  );
}

function Field({
  label, value, mono = false,
}: {
  label: string; value: string; mono?: boolean;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={`mt-1 break-words text-sm font-medium${mono ? " font-mono" : ""}`}>{value}</dd>
    </div>
  );
}

function Raw({
  label, text,
}: {
  label: string; text: string;
}) {
  return (
    <div className="space-y-1">
      <p className="text-xs text-muted-foreground">{label}</p>
      <code className="block break-all rounded bg-muted p-2 text-xs">{text}</code>
    </div>
  );
}
