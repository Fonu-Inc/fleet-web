import type { SystemInstaller } from "@truckmoov/api/auth";
import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { getSystemInstallerReportsQueryOptions } from "@truckmoov/api/auth";
import { formatDayMonthYearTimeInTimezone } from "@truckmoov/app-core/utils/time-utils";
import { Button } from "@/components/shadcn/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import { Skeleton } from "@/components/shadcn/skeleton";
import { usePreferences } from "@/contexts/PreferencesContext";
import {
  capabilityLabel,
  dayLabel,
  fromApiState,
  installerName,
  ratingLabel,
  REPORT_REASON_LABEL,
  slotLabel,
} from "@/features/installers/installerOptions";
import { InstallerAvatar } from "./InstallerAvatar";
import {
  InstallerKycBadge, InstallerStatusBadge,
} from "./InstallerStatusBadge";

const NOT_SENT = "-";
const REPORTS_LIMIT = 20;

function Field({
  label, children, wide = false,
}: {
  label: string;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <div className={wide ? "sm:col-span-2" : undefined}>
      <p className="text-xs text-muted-foreground">{label}</p>
      <div className="font-medium break-words">{children}</div>
    </div>
  );
}

function Section({
  title, children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3 rounded-xl border p-4 text-sm">
      <h3 className="text-sm font-semibold">{title}</h3>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

function InstallerReports({ installer }: { installer: SystemInstaller }) {
  const { timezone } = usePreferences();
  const query = useQuery({
    ...getSystemInstallerReportsQueryOptions({
      installerId: installer.id, limit: REPORTS_LIMIT,
    }),
    enabled: installer.reportCount > 0,
  });
  const items = query.data?.data.items ?? [];
  const total = query.data?.data.total ?? installer.reportCount;

  let body: ReactNode;
  if (installer.reportCount === 0) {
    body = <p className="text-muted-foreground">No reports.</p>;
  }
  else if (query.isLoading) {
    body = <Skeleton className="h-16 w-full" />;
  }
  else if (query.isError) {
    body = (
      <div className="flex items-center gap-2 text-muted-foreground">
        Couldn't load reports.
        <Button
          variant="link"
          className="h-auto p-0"
          onClick={() => void query.refetch()}
        >
          Try again
        </Button>
      </div>
    );
  }
  else {
    body = (
      <ul className="space-y-2">
        {items.map(r => (
          <li
            key={r.id}
            className="rounded-lg border p-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-medium">{REPORT_REASON_LABEL[r.reason] ?? r.reason}</p>
              <p className="text-xs text-muted-foreground">
                {formatDayMonthYearTimeInTimezone(
                  r.createdAt,
                  timezone,
                  "-",
                )}
              </p>
            </div>
            {r.details && <p className="mt-1 break-words text-muted-foreground">{r.details}</p>}
            <p className="mt-1 text-xs text-muted-foreground">{`Reported by ${r.reportedBy.email} to ${r.partnerName}`}</p>
          </li>
        ))}
        {total > items.length && (
          <li className="text-xs text-muted-foreground">{`Showing the latest ${items.length} of ${total}.`}</li>
        )}
      </ul>
    );
  }

  return (
    <section className="space-y-3 rounded-xl border p-4 text-sm">
      <h3 className="text-sm font-semibold">{`Reports (${installer.reportCount})`}</h3>
      {body}
    </section>
  );
}

/** The design app's installer profile dialog (View Installer Details): read-only, no actions. */
export function InstallerProfileSheet({
  installer,
  open,
  onOpenChange,
}: {
  installer: SystemInstaller | null;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  if (!installer)
    return null;

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
    >
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-3 pr-6">
            <InstallerAvatar
              installer={installer}
              size="lg"
            />
            <div className="min-w-0 flex-1">
              <DialogTitle>{installerName(installer)}</DialogTitle>
              <DialogDescription>Installer profile</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <Section title="Personal Information">
          <Field label="Company Name">{installer.partner?.companyName ?? NOT_SENT}</Field>
          <Field label="First Name">{installer.firstName}</Field>
          <Field label="Last Name">{installer.lastName}</Field>
          <Field label="Email">{installer.email}</Field>
          <Field label="Phone Number">{installer.phoneNumber}</Field>
        </Section>

        <Section title="Location and Service Areas">
          <Field label="State">{fromApiState(installer.state)}</Field>
          <Field label="City">{installer.city || NOT_SENT}</Field>
          <Field label="Local Government Area">{installer.lga || NOT_SENT}</Field>
          <Field label="Service Areas">{installer.serviceAreas.map(fromApiState).join(", ") || NOT_SENT}</Field>
          <Field
            label="Capabilities"
            wide
          >
            {installer.capabilities.map(capabilityLabel).join(", ") || NOT_SENT}
          </Field>
        </Section>

        <Section title="Working Schedule">
          <Field label="Working Days">{installer.workingDays.map(dayLabel).join(", ") || NOT_SENT}</Field>
          <Field label="Available Time Slots">{installer.timeSlots.map(slotLabel).join(", ") || NOT_SENT}</Field>
          <Field label="Maximum Simultaneous Jobs">{installer.maxActiveJobs}</Field>
        </Section>

        <Section title="Jobs and Account">
          <Field label="Active Jobs">
            {installer.pendingOffers > 0
              ? `${installer.activeJobs} (${installer.pendingOffers} awaiting acceptance)`
              : installer.activeJobs}
          </Field>
          <Field label="Completed Jobs">{installer.jobsCompleted}</Field>
          <Field label="Average Rating">{ratingLabel(installer)}</Field>
          <Field label="KYC">
            <InstallerKycBadge status={installer.kycStatus} />
          </Field>
          <Field label="Account Status">
            <InstallerStatusBadge status={installer.status} />
          </Field>
        </Section>

        <InstallerReports installer={installer} />
      </DialogContent>
    </Dialog>
  );
}
