import type {
  FleetViolation, ViolationStatus,
} from "@truckmoov/api/fleet";
import { useSetViolationStatus } from "@truckmoov/api/fleet";
import { toast } from "sonner";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/shadcn/select";
import {
  PILL_BASE_CLASS, VIOLATION_STATUS_CLASS, VIOLATION_STATUS_LABEL,
} from "@/features/fleet/components/ui/violations/violationsUi";

/** A violation's review status as a pill that opens Open / Under Review / Resolved. */
export function ViolationStatusSelect({ violation }: { violation: FleetViolation }) {
  const setStatus = useSetViolationStatus();
  return (
    <Select
      value={violation.status}
      disabled={setStatus.isPending}
      onValueChange={v => setStatus.mutate(
        {
          id: violation.id, status: v as ViolationStatus,
        },
        {
          onSuccess: () => toast.success(`Marked ${VIOLATION_STATUS_LABEL[v as ViolationStatus].toLowerCase()}`),
          onError: error => toast.error(error.message),
        },
      )}
    >
      <SelectTrigger
        className={`${PILL_BASE_CLASS} ${VIOLATION_STATUS_CLASS[violation.status]} h-7 w-auto gap-1`}
        aria-label="Violation status"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {(Object.keys(VIOLATION_STATUS_LABEL) as ViolationStatus[]).map(s => (
          <SelectItem
            key={s}
            value={s}
          >
            {VIOLATION_STATUS_LABEL[s]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
