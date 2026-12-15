import type { OnboardingApplication } from "@truckmoov/api/auth";
import type { ServerErrorResponse } from "@truckmoov/api/lib/types";
import {
  getOnboardingLivenessQueryOptions,
  useStartOnboardingLiveness,
} from "@truckmoov/api/auth";
import {
  LIVENESS_STATUS_LABEL,
  livenessPollInterval,
  openLivenessWidget,
} from "@truckmoov/app-core/apply/liveness";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { cn } from "@/lib/utils";

/** An owner operator proves they are the person on the ID card; Next waits for a pass. */
export function LivenessCheck({ application }: { application: OnboardingApplication }) {
  const [
    waiting,
    setWaiting,
  ] = useState(false);
  const [
    error,
    setError,
  ] = useState<string | null>(null);
  const start = useStartOnboardingLiveness();
  const statusQuery = useQuery({
    ...getOnboardingLivenessQueryOptions(application.id),
    refetchInterval: query => livenessPollInterval(
      query.state.data?.data.status,
      waiting,
    ),
  });
  const status = statusQuery.data?.data.status ?? "none";

  async function begin() {
    setError(null);
    try {
      const session = (await start.mutateAsync(application.id)).data;
      if (!session.launch) {
        await statusQuery.refetch();
        return;
      }
      const contact = application.contact;
      const [
        first = "",
        ...rest
      ] = contact.fullName.split(" ");
      await openLivenessWidget(
        session.launch,
        {
          firstName: contact.firstName || first,
          middleName: contact.middleName,
          lastName: contact.lastName || rest.at(-1) || first,
          email: application.organization.businessEmail,
          phone: application.organization.organizationPhone,
        },
        {
          onFinished: () => {
            setWaiting(true);
            void statusQuery.refetch();
          },
          onClosed: () => void statusQuery.refetch(),
          onError: setError,
        },
      );
    }
    catch (caught) {
      setError((caught as ServerErrorResponse).message || "The liveness check could not start. Try again.");
    }
  }

  const tone = status === "passed"
    ? "bg-success/15 text-success hover:bg-success/15"
    : status === "failed"
      ? "bg-destructive/15 text-destructive hover:bg-destructive/15"
      : "bg-muted text-muted-foreground hover:bg-muted";

  return (
    <section
      aria-label="Liveness check"
      className="space-y-3 rounded-2xl border border-border/70 bg-card/60 p-4"
    >
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium text-foreground">Liveness check (Required)</span>
        <Badge className={cn(
          "rounded-full",
          tone,
        )}
        >
          {LIVENESS_STATUS_LABEL[status]}
        </Badge>
      </div>
      <p className="text-xs leading-[17px] text-muted-foreground">
        Take a short face check with your camera. We match it with the photo on your ID record to confirm it is you.
      </p>
      {status === "failed" && statusQuery.data?.data.reason && (
        <p className="text-xs text-destructive">{statusQuery.data.data.reason}</p>
      )}
      {error && <p className="text-xs text-destructive">{error}</p>}
      {status !== "passed" && (
        <Button
          variant="outline"
          size="sm"
          disabled={start.isPending}
          onClick={() => void begin()}
        >
          {start.isPending ? "Starting…" : status === "none" ? "Start liveness check" : "Try again"}
        </Button>
      )}
    </section>
  );
}
