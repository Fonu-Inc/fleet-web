import { useQuery } from "@tanstack/react-query";
import { getUnpaidStockHolds } from "@truckmoov/api/auth/device-stock";
import { formatDayMonthYearTime } from "@truckmoov/app-core/utils/time-utils";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";

/** Applicants' picks that stock covered when made; awaiting payment and never blocking another buyer. */
export function UnpaidStockHolds() {
  const {
    data = [], isPending, isError, refetch,
  } = useQuery({
    queryKey: ["platform-unpaid-stock-holds"], queryFn: getUnpaidStockHolds, refetchInterval: 30_000,
  });
  return (
    <section className="space-y-3 rounded-lg border bg-card p-4">
      <div>
        <h3 className="text-base font-semibold">Assigned to applicants, awaiting payment</h3>
        <p className="text-sm text-muted-foreground">
          Soft holds only: whoever pays first gets the units. Units are allocated when a payment is confirmed.
        </p>
      </div>
      {isPending && <p className="text-sm text-muted-foreground">Loading…</p>}
      {isError && (
        <p
          role="alert"
          className="flex items-center gap-3 text-sm"
        >
          Could not load holds.
          <Button
            variant="outline"
            size="sm"
            onClick={() => void refetch()}
          >
            Retry
          </Button>
        </p>
      )}
      {!isPending && !isError && data.length === 0 && <p className="text-sm text-muted-foreground">No applicant is holding devices right now.</p>}
      {data.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-muted-foreground">
              <tr>
                <th className="py-2 pr-4 font-medium">Applicant</th>
                <th className="py-2 pr-4 font-medium">Model</th>
                <th className="py-2 pr-4 font-medium">Held</th>
                <th className="py-2 pr-4 font-medium">In stock now</th>
                <th className="py-2 pr-4 font-medium">Since</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {data.map(hold => (
                <tr key={hold.requestId}>
                  <td className="py-2 pr-4">
                    <p className="font-medium">{hold.organisation}</p>
                    <p className="text-xs text-muted-foreground">
                      {`${hold.reference} · ${hold.stage.replace(
                        /_/g,
                        " ",
                      )}`}
                    </p>
                  </td>
                  <td className="py-2 pr-4">{`${hold.manufacturer} ${hold.model}`}</td>
                  <td className="py-2 pr-4">{hold.quantity}</td>
                  <td className="py-2 pr-4">
                    {hold.available < hold.quantity
                      ? <Badge variant="destructive">{`${hold.available} (short)`}</Badge>
                      : hold.available}
                  </td>
                  <td className="py-2 pr-4 text-muted-foreground">{hold.heldAt ? formatDayMonthYearTime(hold.heldAt) : "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
