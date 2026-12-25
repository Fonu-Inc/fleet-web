import type { InstallerJobDetail } from "@truckmoov/api/auth";
import { useStartInstallerJob } from "@truckmoov/api/auth";
import { nowIso } from "@truckmoov/app-core/utils/time-utils";
import {
  useEffect, useState,
} from "react";
import { createArrivalCheck } from "@/features/jobs/utils/arrival";

/**
 * Starts the fitting when the installer reaches the site, once: after a refusal the page's Start
 * Installation button is the way to try again. Positions are only compared here, never sent or kept.
 */
export function useStartOnArrival({
  job, line, located,
}: {
  job: InstallerJobDetail;
  line?: [number, number][];
  /** The installer has shared their location on this page. */
  located: boolean;
}) {
  const {
    mutate, isIdle, error,
  } = useStartInstallerJob();
  const [
    startedAt,
    setStartedAt,
  ] = useState<string | null>(null);
  const [
    refused,
    setRefused,
  ] = useState(false);
  const latitude = job.customer.position?.latitude;
  const longitude = job.customer.position?.longitude;
  const watching = located && !refused && isIdle && job.status === "en_route" && latitude !== undefined && longitude !== undefined;

  useEffect(
    () => {
      if (!watching)
        return;
      const roadEnd = line?.at(-1);
      const hasArrived = createArrivalCheck([
        [
          latitude,
          longitude,
        ],
        ...(roadEnd ? [roadEnd] : []),
      ]);
      let done = false;
      const watch = navigator.geolocation.watchPosition(
        (position) => {
          if (done || !hasArrived(position))
            return;
          done = true;
          mutate(
            { jobId: job.id },
            { onSuccess: () => setStartedAt(nowIso()) },
          );
        },
        (problem) => {
          // Anything but a withdrawn permission can recover by itself.
          if (problem.code === 1)
            setRefused(true);
        },
        { enableHighAccuracy: true },
      );
      return () => {
        done = true;
        navigator.geolocation.clearWatch(watch);
      };
    },
    [
      watching,
      latitude,
      longitude,
      line,
      job.id,
      mutate,
    ],
  );

  return {
    watching, startedAt, error,
  };
}
