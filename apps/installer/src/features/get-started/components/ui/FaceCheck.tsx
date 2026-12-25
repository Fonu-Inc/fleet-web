import type { LivenessApplicant } from "@truckmoov/app-core/apply/liveness";
import { useQuery } from "@tanstack/react-query";
import {
  installerLivenessQueryOptions, useOpenInstallerLiveness,
} from "@truckmoov/api/auth/installer-kyc";
import {
  LIVENESS_STATUS_LABEL, livenessPollInterval, openLivenessWidget,
} from "@truckmoov/app-core/apply/liveness";
import { useState } from "react";
import { Button } from "@/components/shadcn/button";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/shared/components/ui/Card";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";

/** The installer proves they are the person on the ID. The server refuses the submission until this is done. */
export function FaceCheck({
  person, saveId,
}: {
  person: LivenessApplicant;
  /** Saves the ID type and number the face is matched to; throws with the reason when it cannot. */
  saveId: () => Promise<void>;
}) {
  const [
    waiting,
    setWaiting,
  ] = useState(false);
  const [
    starting,
    setStarting,
  ] = useState(false);
  const [
    error,
    setError,
  ] = useState<string | null>(null);
  const open = useOpenInstallerLiveness();
  const result = useQuery({
    ...installerLivenessQueryOptions(),
    refetchInterval: query => livenessPollInterval(
      query.state.data?.status,
      waiting,
    ),
  });
  const status = result.data?.status ?? "none";
  const done = status === "passed" || status === "review";

  const begin = async () => {
    setError(null);
    setStarting(true);
    try {
      await saveId();
      const { launch } = await open.mutateAsync();
      if (launch) {
        await openLivenessWidget(
          launch,
          person,
          {
            onFinished: () => {
              setWaiting(true);
              void result.refetch();
            },
            onClosed: () => void result.refetch(),
            onError: setError,
          },
        );
      }
      else {
        await result.refetch();
      }
    }
    catch (caught) {
      setError((caught as Error).message || "The face check could not start. Try again.");
    }
    finally {
      setStarting(false);
    }
  };

  return (
    <Card className="rounded-2xl">
      <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
        <div className="space-y-1.5">
          <CardTitle className="text-base">Face Check (Required)</CardTitle>
          <CardDescription>Take a short face check with your camera. We match it with the photo on your ID record to confirm it is you.</CardDescription>
        </div>
        <StatusBadge value={LIVENESS_STATUS_LABEL[status]} />
      </CardHeader>
      <CardContent className="space-y-3">
        {!done && result.data?.reason && <p className="text-sm text-destructive">{result.data.reason}</p>}
        {error && (
          <p
            role="alert"
            className="text-sm text-destructive"
          >
            {error}
          </p>
        )}
        {done
          ? <p className="text-sm text-muted-foreground">Your face check is done. You can submit your verification.</p>
          : (
              <Button
                type="button"
                variant="outline"
                loading={starting}
                onClick={() => void begin()}
              >
                {status === "none" ? "Start Face Check" : "Try Again"}
              </Button>
            )}
      </CardContent>
    </Card>
  );
}
