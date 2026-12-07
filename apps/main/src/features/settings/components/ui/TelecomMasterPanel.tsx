import type { SystemTelecomMasterStatus } from "@truckmoov/api/auth";
import { useQuery } from "@tanstack/react-query";
import { getTenantTelecomMasterQueryOptions } from "@truckmoov/api/auth";
import { formatWithPattern } from "@truckmoov/app-core/utils/time-utils";
import { Phone } from "lucide-react";
import { Badge } from "@/components/shadcn/badge";

const STATUS_LABEL: Record<SystemTelecomMasterStatus, string> = {
  not_selected: "Not Selected",
  pending_verification: "Pending Verification",
  verified: "Verified",
  allocation_pending: "Allocation Pending",
  allocated: "Allocated",
  verification_failed: "Verification Failed",
  allocation_failed: "Allocation Failed",
};

const STATUS_TONE: Record<SystemTelecomMasterStatus, string> = {
  not_selected: "bg-muted text-muted-foreground border-border",
  pending_verification: "bg-warning/15 text-warning border-warning/30",
  allocation_pending: "bg-warning/15 text-warning border-warning/30",
  verified: "bg-success/15 text-success border-success/30",
  allocated: "bg-success/15 text-success border-success/30",
  verification_failed: "bg-destructive/15 text-destructive border-destructive/30",
  allocation_failed: "bg-destructive/15 text-destructive border-destructive/30",
};

function formatTmNumber(msisdn: string) {
  return /^234\d{10}$/.test(msisdn)
    ? `+234 ${msisdn.slice(
      3,
      6,
    )} ${msisdn.slice(
      6,
      9,
    )} ${msisdn.slice(9)}`
    : msisdn;
}

function Item({
  label, value,
}: {
  label: string; value: React.ReactNode;
}) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-sm font-medium text-foreground break-words">{value}</dd>
    </div>
  );
}

const CARD_CLASS = "rounded-2xl surface-sleek text-card-foreground bg-card/50 border-border/50";
const CARD_HEADER_CLASS = "flex flex-col space-y-1.5 p-6 pb-4";
const CARD_TITLE_CLASS = "text-base font-semibold leading-none tracking-tight text-foreground font-display";

/**
 * The design app's read-only "Telecom Master Number" card on the Organization tab.
 * The number is chosen in the apply wizard; changing it goes through support.
 */
export function TelecomMasterPanel() {
  const {
    data, isLoading, isError,
  } = useQuery(getTenantTelecomMasterQueryOptions());
  if (isError)
    return null;
  const request = data?.data?.request ?? null;
  const failed = request?.status === "verification_failed" || request?.status === "allocation_failed";

  return (
    <div className={CARD_CLASS}>
      <div className={CARD_HEADER_CLASS}>
        <h3 className={`${CARD_TITLE_CLASS} flex items-center gap-2`}>
          <Phone className="h-4 w-4" />
          Telecom Master Number
        </h3>
        <p className="text-sm text-muted-foreground">
          Your account&apos;s Telcom Master number for fleet management service. This is separate from your tracking device SIMs.
        </p>
      </div>
      <div className="p-6 pt-0">
        {isLoading
          ? <p className="text-sm text-muted-foreground">Loading…</p>
          : request
            ? (
                <>
                  <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <Item
                      label="Telematics Number"
                      value={request.msisdn ? formatTmNumber(request.msisdn) : "Awaiting allocation"}
                    />
                    <Item
                      label="Number Type"
                      value={request.numberType === "existing" ? "Existing" : "Newly Allocated"}
                    />
                    <Item
                      label="Network"
                      value="MTN"
                    />
                    <Item
                      label="Status"
                      value={(
                        <Badge
                          variant="outline"
                          className={STATUS_TONE[request.status]}
                        >
                          {STATUS_LABEL[request.status]}
                        </Badge>
                      )}
                    />
                    <Item
                      label="Date Added"
                      value={formatWithPattern(
                        request.createdAt,
                        "d MMM yyyy, h:mm a",
                      )}
                    />
                    <Item
                      label="Enterprise Account"
                      value={request.organizationName}
                    />
                    {request.numberType === "new" && (
                      <Item
                        label="SIM Serial Number"
                        value={request.simSerial || "-"}
                      />
                    )}
                    {failed && request.failureReason && (
                      <Item
                        label="Reason"
                        value={request.failureReason}
                      />
                    )}
                  </dl>
                  <p className="mt-4 text-xs text-muted-foreground">To change or replace your telematics number, contact support, it can&apos;t be edited here.</p>
                </>
              )
            : (
                <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
                  No Number has been assigned to your account yet.
                </p>
              )}
      </div>
    </div>
  );
}
