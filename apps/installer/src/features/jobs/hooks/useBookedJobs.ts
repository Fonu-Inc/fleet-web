import { useInstallerBookedJobs } from "@truckmoov/api/auth";
import { lagosDay } from "@/features/jobs/utils/dayBookings";

/** The accepted jobs on the days these offers are booked for, in one request; undefined while that is not known. */
export function useBookedJobs(offers: { scheduledAt: string }[]) {
  const days = offers.map(o => lagosDay(o.scheduledAt)).sort();
  const booked = useInstallerBookedJobs(
    days[0],
    days.at(-1),
  );
  // After a failed refresh the old answer may be wrong, so it counts as unknown.
  return booked.isError ? undefined : booked.data;
}
