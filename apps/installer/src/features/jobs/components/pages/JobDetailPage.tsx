import type {
  InstallerChecklistItem, InstallerJobDetail,
} from "@truckmoov/api/auth";
import type { ReactNode } from "react";
import {
  useAcceptInstallerJob,
  useCompleteInstallerJob,
  useInstallerDisplayPreferences,
  useInstallerJob,
  useInstallerOptions,
  useInstallerSupportTicket,
  useSetInstallerChecklistItem,
  useSetOffInstallerJob,
  useStartInstallerJob,
} from "@truckmoov/api/auth";
import {
  formatDayMonthYearTimeInTimezone,
  formatTime12InTimezone,
} from "@truckmoov/app-core/utils/time-utils";
import {
  AlertTriangle,
  Ban,
} from "lucide-react";
import { useState } from "react";
import {
  useNavigate,
  useParams,
} from "react-router";
import { toast } from "sonner";
import { QueryState } from "@/components/QueryState";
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
import { Button } from "@/components/shadcn/button";
import { Checkbox } from "@/components/shadcn/checkbox";
import { Progress } from "@/components/shadcn/progress";
import { Skeleton } from "@/components/shadcn/skeleton";
import { RejectOfferForm } from "@/features/jobs/components/forms/RejectOfferForm";
import { ReportIssueForm } from "@/features/jobs/components/forms/ReportIssueForm";
import { DayNote } from "@/features/jobs/components/ui/DayNote";
import { EvidenceCard } from "@/features/jobs/components/ui/EvidenceCard";
import { GettingThereCard } from "@/features/jobs/components/ui/GettingThereCard";
import { InfoTile } from "@/features/jobs/components/ui/InfoTile";
import { InstallationReportCard } from "@/features/jobs/components/ui/InstallationReportCard";
import { InstallationUnitsTabs } from "@/features/jobs/components/ui/InstallationUnitsTabs";
import { InstallerJobStatusBadge } from "@/features/jobs/components/ui/InstallerJobStatusBadge";
import { useBookedJobs } from "@/features/jobs/hooks/useBookedJobs";
import { evidenceCoverage } from "@/features/jobs/utils/evidenceUpload";
import { CONTACT_HIDDEN } from "@/features/jobs/utils/jobRows";
import { PageTitle } from "@/shared/components/layout/PageTitle";
import {
  Card, CardContent, CardHeader, CardTitle,
} from "@/shared/components/ui/Card";
import { ToneBadge } from "@/shared/components/ui/ToneBadge";

// Display Preferences default (TRU-FE-21) until the installer picks another zone.
const DEFAULT_ZONE = "Africa/Lagos";

function useZone() {
  return useInstallerDisplayPreferences().data?.data.timezone ?? DEFAULT_ZONE;
}

/** Why a gated item cannot be ticked yet, from data already on the job; null once the gate is open. */
function gateReason(job: InstallerJobDetail, item: InstallerChecklistItem): string | null {
  if (item.gated === "device_communicating") {
    if (!job.units.length || job.units.some(u => !u.device))
      return "Waiting for a device to be bound to every unit.";
    if (job.units.some(u => u.device?.verificationStatus !== "verified"))
      return "Set up the device in Device Setup first (it must be confirmed).";
  }
  if (item.gated === "evidence") {
    const {
      covered, total, met,
    } = evidenceCoverage(
      job.units,
      job.evidence,
    );
    if (!met)
      return `Upload at least one photo for each vehicle first (${covered} of ${total} vehicles covered)`;
  }
  return null;
}

/**
 * The design's installer job page (`/jobs/:jobId`), from GET /auth/installer/jobs/:jobId.
 * Accept, Start, the checklist, evidence and Complete are gated by `job.actions`.
 */
export default function JobDetailPage() {
  const { jobId } = useParams();
  const navigate = useNavigate();
  const jobQuery = useInstallerJob(jobId);
  const zone = useZone();
  const loaded = jobQuery.data?.data;
  const booked = useBookedJobs(loaded?.actions.canAccept ? [loaded.customer] : []);

  const accept = useAcceptInstallerJob();
  const setOff = useSetOffInstallerJob();
  const start = useStartInstallerJob();
  const complete = useCompleteInstallerJob();

  const [
    issueOpen,
    setIssueOpen,
  ] = useState(false);
  const [
    rejectOpen,
    setRejectOpen,
  ] = useState(false);
  const [
    completeOpen,
    setCompleteOpen,
  ] = useState(false);
  const [
    acknowledged,
    setAcknowledged,
  ] = useState(false);

  if (jobQuery.isLoading) {
    return (
      <div
        className="space-y-6"
        aria-busy="true"
        aria-label="Loading job"
      >
        <Skeleton className="h-16 w-full rounded-2xl" />
        <Skeleton className="h-72 w-full rounded-2xl" />
        <Skeleton className="h-48 w-full rounded-2xl" />
      </div>
    );
  }

  const job = jobQuery.data?.data;
  if (!job) {
    const notFound = jobQuery.error?.statusCode === 404;
    return (
      <Card>
        <CardContent className="py-16 text-center">
          <p className="text-sm font-medium">{notFound ? "Installation job not found" : "Unable to load this job"}</p>
          <p className="text-xs text-muted-foreground">
            {notFound ? "This job is not assigned to you, or it no longer exists." : jobQuery.error?.message}
          </p>
          {!notFound && (
            <Button
              variant="outline"
              className="mr-2 mt-4"
              onClick={() => jobQuery.refetch()}
            >
              Try again
            </Button>
          )}
          <Button
            className="mt-4"
            onClick={() => navigate("/jobs")}
          >
            Back to Installations
          </Button>
        </CardContent>
      </Card>
    );
  }

  const { actions } = job;
  const run = (label: string, mutation: typeof setOff | typeof start | typeof accept | typeof complete, done: string, after?: () => void) =>
    mutation.mutate(
      { jobId: job.id },
      {
        onSuccess: () => {
          toast.success(done);
          after?.();
        },
        onError: error => toast.error(error.statusCode === 409 && /changed while/i.test(error.message)
          ? "This job changed. It has been reloaded."
          : error.message || `${label} failed.`),
      },
    );

  const time = formatTime12InTimezone(
    job.customer.scheduledAt,
    zone,
  );
  const plate = job.units[0]?.vehicle?.registrationNumber ?? job.jobNumber;
  const offer = actions.canAccept;
  const contactHidden = offer && job.customer.phone === null;
  const canSetOff = job.status === "scheduled" || job.status === "overdue";
  const scheduled = canSetOff || job.status === "en_route";
  const inProgress = job.status === "in_progress";
  // An offer nobody accepted goes overdue too; its held-back phone is what tells it apart.
  const showsRoute = (scheduled || inProgress) && !(job.status === "overdue" && job.customer.phone === null);
  const { checklist } = job;
  const allTicked = checklist.total > 0 && checklist.completed === checklist.total;
  return (
    <>
      <div className="space-y-6">
        <div>
          <PageTitle
            title={job.customer.customerName || job.jobNumber}
            description={`Installation details · ${plate}`}
            actions={(
              <div className="flex flex-wrap items-center gap-2">
                {offer
                  ? (
                      <>
                        <Button
                          loading={accept.isPending}
                          onClick={() => run(
                            "Accept",
                            accept,
                            "Offer accepted and scheduled.",
                          )}
                        >
                          Accept
                        </Button>
                        <Button
                          variant="destructive"
                          disabled={accept.isPending}
                          onClick={() => setRejectOpen(true)}
                        >
                          Reject
                        </Button>
                      </>
                    )
                  : (
                      <>
                        <InstallerJobStatusBadge status={job.status} />
                        {canSetOff && (
                          <Button
                            variant="outline"
                            loading={setOff.isPending}
                            disabled={start.isPending}
                            onClick={() => run(
                              "On my way",
                              setOff,
                              "The customer has been told you are on the way.",
                            )}
                          >
                            I'm on my way
                          </Button>
                        )}
                        {scheduled && (
                          <Button
                            loading={start.isPending}
                            disabled={!actions.canStart}
                            onClick={() => run(
                              "Start",
                              start,
                              "Installation started.",
                            )}
                          >
                            Start Installation
                          </Button>
                        )}
                        {inProgress && (
                          <Button
                            variant="destructive"
                            className="gap-2"
                            onClick={() => setIssueOpen(true)}
                          >
                            <AlertTriangle className="h-4 w-4" />
                            {" "}
                            Report Issue
                          </Button>
                        )}
                      </>
                    )}
              </div>
            )}
          />
          {offer && (
            <DayNote
              booked={booked}
              scheduledAt={job.customer.scheduledAt}
              zone={zone}
              className="-mt-3"
            />
          )}
        </div>

        {job.status === "cancelled" && (
          <div className="flex items-start gap-3 rounded-2xl border border-destructive/40 bg-destructive/10 p-4">
            <Ban className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-destructive">This installation job was cancelled</p>
              {/* ponytail: the job detail API has no cancellation reason or date yet. */}
              <p className="text-sm text-foreground">
                <span className="font-medium">Reason: </span>
                No reason was provided.
              </p>
            </div>
          </div>
        )}

        {scheduled && !actions.canStart && (
          <p className="rounded-xl border border-dashed p-3 text-xs text-muted-foreground">
            {`Installation Job Scheduled for: ${job.customer.scheduledDate}, ${time}.`}
          </p>
        )}

        {job.issues[0] && <IssueCard ticketId={job.issues[0].ticketId} />}

        {job.status !== "completed" && (
          <div className="space-y-6">
            <SectionCard title="Customer & Site Details">
              <InfoTile
                label="Company Name"
                value={job.customer.customerName}
              />
              <InfoTile
                label="Site Contact Name"
                value={job.customer.contactName}
              />
              <InfoTile
                label="Site Contact Phone No."
                value={job.customer.phone ?? (contactHidden && CONTACT_HIDDEN)}
              />
              <InfoTile
                label="Site Contact Email"
                value={job.customer.email ?? (contactHidden && CONTACT_HIDDEN)}
              />
              <InfoTile
                label="Installation Address"
                value={job.customer.address}
              />
              <InfoTile
                label="Installation Date and Time"
                value={`${job.customer.scheduledDate}, ${time}`}
              />
              <InfoTile
                label="Installation Notes"
                value={job.customer.notes}
              />
            </SectionCard>
            {showsRoute && (
              <GettingThereCard
                key={job.id}
                job={job}
                zone={zone}
                refreshing={jobQuery.isFetching}
              />
            )}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Installation Units</CardTitle>
              </CardHeader>
              <CardContent>
                <InstallationUnitsTabs
                  job={job}
                  setup={inProgress || job.status === "issue_reported" ? "live" : undefined}
                />
              </CardContent>
            </Card>
          </div>
        )}

        {inProgress && <ChecklistCard job={job} />}
        {(inProgress || job.status === "issue_reported") && (
          <EvidenceCard
            job={job}
            zone={zone}
          />
        )}
        {inProgress && (
          <Card>
            <CardContent className="flex flex-wrap items-center justify-between gap-3 p-5">
              {allTicked
                ? (
                    <label className="flex flex-1 min-w-[240px] cursor-pointer items-start gap-3 rounded-xl border bg-muted/40 p-3 text-sm">
                      <Checkbox
                        checked={acknowledged}
                        onCheckedChange={v => setAcknowledged(!!v)}
                        className="mt-0.5"
                      />
                      <span>I acknowledge that I have completed the installation, carried out all routine checks and verifications, attached the installation evidence, and the customer is satisfied with the work.</span>
                    </label>
                  )
                : <p className="text-sm text-muted-foreground">Complete every checklist item to finish the installation.</p>}
              <Button
                disabled={!allTicked || !acknowledged || !actions.canComplete}
                onClick={() => setCompleteOpen(true)}
              >
                Complete Installation
              </Button>
            </CardContent>
          </Card>
        )}

        {job.status === "completed" && (
          <InstallationReportCard
            job={job}
            time={time}
            zone={zone}
          />
        )}
      </div>

      <ReportIssueForm
        jobId={job.id}
        open={issueOpen}
        onOpenChange={setIssueOpen}
      />

      <RejectOfferForm
        offer={rejectOpen
          ? {
              jobId: job.id, companyName: job.customer.customerName, scheduledAt: job.customer.scheduledAt,
            }
          : null}
        zone={zone}
        onClose={() => setRejectOpen(false)}
        onRejected={() => navigate(
          "/jobs?tab=offers",
          { replace: true },
        )}
      />

      <AlertDialog
        open={completeOpen}
        onOpenChange={setCompleteOpen}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Submit installation</AlertDialogTitle>
            <AlertDialogDescription>Review the summary before submitting. This updates the job status across the platform.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={!acknowledged || complete.isPending}
              onClick={() => run(
                "Complete",
                complete,
                "Installation completed successfully.",
                () => setAcknowledged(false),
              )}
            >
              Complete Installation
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

/** The design's titled field grid (`kds`). */
function SectionCard({
  title, children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3 sm:grid-cols-2">{children}</CardContent>
    </Card>
  );
}

/** The job's newest issue, read from its support ticket (GET support/tickets/:id). */
function IssueCard({ ticketId }: { ticketId: string }) {
  const zone = useZone();
  const ticketQuery = useInstallerSupportTicket(ticketId);
  const ticket = ticketQuery.data?.data;
  const categories = useInstallerOptions().data?.data.supportCategories ?? [];
  const area = categories.find(c => c.key === ticket?.category)?.chips?.find(c => c.key === ticket?.issueCode)?.label;

  return (
    <Card className="border-destructive/40">
      <CardHeader>
        <CardTitle className="text-base text-destructive">Issue Reported</CardTitle>
      </CardHeader>
      <CardContent>
        <QueryState
          query={ticketQuery}
          errorMessage="Unable to load the reported issue."
          skeleton={(
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                0,
                1,
                2,
                3,
              ].map(i => (
                <Skeleton
                  key={i}
                  className="h-16 rounded-xl"
                />
              ))}
            </div>
          )}
        >
          {ticket && (
            <div className="grid gap-3 sm:grid-cols-2">
              <InfoTile
                label="Issue Type"
                value={ticket.categoryLabel}
              />
              <InfoTile
                label="Affected Area"
                value={area ?? ticket.categoryLabel}
              />
              <InfoTile
                label="Reported By"
                value={ticket.reporter}
              />
              <InfoTile
                label="Date Reported"
                value={formatDayMonthYearTimeInTimezone(
                  ticket.createdAt,
                  zone,
                )}
              />
              <div className="sm:col-span-2">
                <InfoTile
                  label="Issue Description"
                  value={ticket.description}
                />
              </div>
              <div className="sm:col-span-2">
                <InfoTile
                  label="Attached Evidence"
                  value={`${ticket.attachments.length} file(s)`}
                />
              </div>
            </div>
          )}
        </QueryState>
      </CardContent>
    </Card>
  );
}

function ChecklistCard({ job }: { job: InstallerJobDetail }) {
  const tick = useSetInstallerChecklistItem();
  const {
    completed, total,
  } = job.checklist;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center justify-between gap-2">
          <span>Installation Checklist</span>
          <ToneBadge
            variant="secondary"
            className="rounded-full"
          >
            {`Installation Progress, ${completed}/${total} completed`}
          </ToneBadge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <Progress value={total ? (completed / total) * 100 : 0} />
        {job.checklist.groups.map(group => (
          <div
            key={group.key}
            className="space-y-2"
          >
            <p className="text-sm font-semibold">{group.label}</p>
            {group.items.map((item) => {
              const reason = item.auto
                ? item.checked ? "Checked from the device's data" : "Ticks itself once the device's data shows it"
                : item.checked ? null : gateReason(
                  job,
                  item,
                );
              const inFlight = tick.isPending && tick.variables?.itemKey === item.key;
              const blocked = !!item.auto || !job.actions.canTick || !!reason;
              return (
                <label
                  key={item.key}
                  className={`flex items-center gap-3 rounded-xl border p-3 text-sm ${item.auto ? "cursor-default" : blocked ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
                  data-auto={item.auto || undefined}
                >
                  <Checkbox
                    checked={item.checked}
                    disabled={blocked || inFlight}
                    aria-describedby={reason ? `gate-${item.key}` : undefined}
                    onCheckedChange={v => tick.mutate(
                      {
                        jobId: job.id,
                        itemKey: item.key,
                        data: { checked: !!v },
                      },
                      {
                        onError: error => toast.error(error.statusCode === 409 && /changed while/i.test(error.message)
                          ? "This job changed. It has been reloaded."
                          : "Could not update the checklist. Try again."),
                      },
                    )}
                  />
                  <span>
                    {item.label}
                    {reason && (
                      <span
                        id={`gate-${item.key}`}
                        className="block text-xs text-muted-foreground"
                      >
                        {reason}
                      </span>
                    )}
                  </span>
                </label>
              );
            })}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
