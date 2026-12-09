import type { SystemInstaller } from "@truckmoov/api/auth";
import type { ReactNode } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import {
  capabilityLabel,
  fromApiState,
  installerName,
} from "@/features/installers/installerOptions";
import { InstallerAvatar } from "./InstallerAvatar";
import { InstallerStatusBadge } from "./InstallerStatusBadge";

/** Fields the installer API does not send yet. */
const NOT_SENT = "-";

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

/**
 * The design app's installer profile dialog (View Installer Details): four
 * read-only sections, no actions.
 *
 * ponytail: the API sends no company (device partner), LGA, working days, time
 * slots, rating or KYC status per installer; those fields show "-" until it does.
 */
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
          <Field label="Company Name">{NOT_SENT}</Field>
          <Field label="First Name">{installer.firstName}</Field>
          <Field label="Last Name">{installer.lastName}</Field>
          <Field label="Email">{installer.email}</Field>
          <Field label="Phone Number">{installer.phoneNumber}</Field>
        </Section>

        <Section title="Location and Service Areas">
          <Field label="State">{fromApiState(installer.state)}</Field>
          <Field label="City">{installer.city || NOT_SENT}</Field>
          <Field label="Local Government Area">{NOT_SENT}</Field>
          <Field label="Service Areas">{installer.serviceAreas.map(fromApiState).join(", ") || NOT_SENT}</Field>
          <Field
            label="Capabilities"
            wide
          >
            {installer.capabilities.map(capabilityLabel).join(", ") || NOT_SENT}
          </Field>
        </Section>

        <Section title="Working Schedule">
          <Field label="Working Days">{NOT_SENT}</Field>
          <Field label="Available Time Slots">{NOT_SENT}</Field>
          <Field label="Maximum Simultaneous Jobs">{installer.maxActiveJobs}</Field>
        </Section>

        <Section title="Jobs and Account">
          <Field label="Current Jobs">{installer.activeJobs}</Field>
          <Field label="Completed Jobs">{installer.jobsCompleted}</Field>
          <Field label="Average Rating">{NOT_SENT}</Field>
          <Field label="KYC">{NOT_SENT}</Field>
          <Field label="Account Status">
            <InstallerStatusBadge status={installer.status} />
          </Field>
        </Section>
      </DialogContent>
    </Dialog>
  );
}
