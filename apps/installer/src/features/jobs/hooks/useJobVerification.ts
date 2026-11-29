import type { InstallerJobDetail } from "@truckmoov/api/auth";
import type { InstallerDeviceVerificationItem } from "@truckmoov/api/fleet";
import { AUTH_QUERY_KEY } from "@truckmoov/api/auth";
import { useInstallerDeviceVerification } from "@truckmoov/api/fleet";
import { queryClient } from "@truckmoov/api/lib/query-client";
import {
  useEffect,
  useRef,
  useState,
} from "react";

export type VerificationStatus = InstallerDeviceVerificationItem["status"];

type Unit = InstallerJobDetail["units"][number];

const POLL_MS = 5000;
const FALLBACK_REASON = "No signal arrived in time. Check the tracker’s power, SIM and settings.";

/**
 * Verification state for every device on the job. While one is waiting and the job is in
 * progress the monitor is polled; the job is re-read once when the monitor and the job disagree
 * (typically waiting -> verified), because the checklist gate reads the job.
 */
export function useJobVerification(job: InstallerJobDetail) {
  const jobId = job.id;
  const active = job.status === "in_progress";
  const hasDevice = job.units.some(u => u.device);
  const waiting = job.units.some(u => u.device?.verificationStatus === "waiting");
  const monitor = useInstallerDeviceVerification({
    enabled: active && hasDevice,
    refetchInterval: active && waiting ? POLL_MS : false,
  });
  const [
    checking,
    setChecking,
  ] = useState(false);

  const monitorItems = monitor.data?.data.items;
  const item = (unit: Unit) => monitorItems?.find(i => i.deviceId === unit.device?.id);
  const jobStatus = (unit: Unit): VerificationStatus => unit.device?.verificationStatus ?? "not_started";
  const statusOf = (unit: Unit): VerificationStatus => item(unit)?.status ?? jobStatus(unit);

  const mismatch = job.units
    .filter(u => item(u) && item(u)!.status !== jobStatus(u))
    .map(u => `${u.device?.id}:${item(u)!.status}`)
    .join(",");
  const seenMismatchRef = useRef("");
  useEffect(
    () => {
      if (mismatch && mismatch !== seenMismatchRef.current)
        void queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.installerJob(jobId) });
      seenMismatchRef.current = mismatch;
    },
    [
      mismatch,
      jobId,
    ],
  );

  const reasonOf = (unit: Unit) => (statusOf(unit) === "failed" ? (item(unit)?.errors[0]?.message ?? FALLBACK_REASON) : null);

  async function checkStatus() {
    setChecking(true);
    await Promise.allSettled([
      monitor.refetch(),
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.installerJob(jobId) }),
    ]);
    setChecking(false);
  }

  return {
    active,
    beforeStart: [
      "assigned",
      "scheduled",
      "overdue",
    ].includes(job.status),
    statusOf,
    reasonOf,
    checkStatus,
    checking,
  };
}

export type JobVerification = ReturnType<typeof useJobVerification>;
