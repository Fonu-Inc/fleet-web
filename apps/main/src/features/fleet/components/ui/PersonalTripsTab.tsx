import { useQuery } from "@tanstack/react-query";
import { useVehicles } from "@truckmoov/api/fleet";
import { getVehicleTripsQueryOptions } from "@truckmoov/api/tracking";
import { format } from "date-fns";
import {
  CircleCheckBig, Download, Gauge, MapPin, Route, Truck,
} from "lucide-react";
import {
  useMemo, useState,
} from "react";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/shadcn/select";
import { Skeleton } from "@/components/shadcn/skeleton";
import {
  tripCoordinates, tripPlaceName,
} from "@/features/fleet/utils/tripPlace";
import { IN_PROGRESS_SPEED } from "@/features/fleet/utils/tripSpeed";
import { PageHeader } from "@/shared/components/layout/PageHeader";

const CARD_CLASS = "rounded-2xl surface-sleek text-card-foreground surface-sleek border-border/50";
const TH_CLASS = "h-12 px-4 text-left align-middle font-medium text-muted-foreground text-sm";
const TD_CLASS = "p-4 align-middle text-sm whitespace-nowrap";

const RANGES = [
  {
    key: "7", label: "Last 7 days", days: 7,
  },
  {
    key: "30", label: "Last 30 days", days: 30,
  },
] as const;

function duration(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function when(iso: string) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "-" : format(
    d,
    "dd MMM yyyy, hh:mm aaa",
  );
}

function Stat({
  icon: Icon, label, value,
}: {
  icon: React.ElementType; label: string; value: string | null;
}) {
  return (
    <div className={CARD_CLASS}>
      <div className="flex items-center gap-3 p-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10">
          <Icon className="h-5 w-5 text-primary" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-xs text-muted-foreground">{label}</p>
          {value === null ? <Skeleton className="mt-1 h-7 w-12" /> : <p className="truncate text-xl font-bold">{value}</p>}
        </div>
      </div>
    </div>
  );
}

/** Owner operators drive their own vehicles, so their trips are the journeys found in the tracker's positions. */
export function PersonalTripsTab() {
  const vehiclesQuery = useVehicles();
  const vehicles = useMemo(
    () => vehiclesQuery.data?.data ?? [],
    [vehiclesQuery.data?.data],
  );
  const [
    rangeKey,
    setRangeKey,
  ] = useState<string>("7");
  const [
    vehicleFilter,
    setVehicleFilter,
  ] = useState("all");
  const [
    statusFilter,
    setStatusFilter,
  ] = useState("all");
  const period = useMemo(
    () => {
      const days = RANGES.find(r => r.key === rangeKey)?.days ?? 7;
      const to = new Date();
      return {
        from: new Date(to.getTime() - days * 86_400_000).toISOString(), to: to.toISOString(),
      };
    },
    [rangeKey],
  );
  const vehicleIds = useMemo(
    () => vehicles.map(v => v.id).slice(
      0,
      50,
    ),
    [vehicles],
  );
  const tripsQuery = useQuery(getVehicleTripsQueryOptions({
    vehicleIds, ...period,
  }));
  const byId = useMemo(
    () => new Map(vehicles.map(v => [
      v.id,
      v,
    ])),
    [vehicles],
  );
  const label = (id: string) => {
    const v = byId.get(id);
    return v ? [
      v.plateNumber,
      [
        v.make,
        v.model,
      ].filter(Boolean).join(" "),
    ].filter(Boolean).join(" · ") : "Vehicle";
  };

  const trips = tripsQuery.data?.trips ?? [];
  const filtered = trips.filter(t => (vehicleFilter === "all" || t.vehicle_id === vehicleFilter)
    && (statusFilter === "all" || t.status === statusFilter));
  const loading = vehiclesQuery.isLoading || tripsQuery.isLoading;
  const totalKm = filtered.reduce(
    (sum, t) => sum + t.distance_km,
    0,
  );

  const handleExport = () => {
    if (!filtered.length) {
      toast.info("Nothing to export");
      return;
    }
    const rows = [
      [
        "Vehicle",
        "Start point",
        "Start coordinates",
        "Destination",
        "Destination coordinates",
        "Distance (km)",
        "Average speed (km/h)",
        "Max speed (km/h)",
        "Duration",
        "Status",
        "Started",
        "Ended",
      ],
      ...filtered.map(t => [
        label(t.vehicle_id),
        tripPlaceName(t.start),
        tripCoordinates(t.start),
        tripPlaceName(t.end),
        tripCoordinates(t.end),
        t.distance_km,
        t.status === "active" ? IN_PROGRESS_SPEED : t.avg_speed_kph ?? "-",
        t.max_speed_kph ?? "-",
        duration(t.duration_minutes),
        t.status === "active" ? "In progress" : "Completed",
        when(t.started_at),
        t.status === "active" ? "-" : when(t.ended_at),
      ]),
    ];
    const csv = rows.map(r => r.map(c => `"${String(c).replace(
      /"/g,
      "\"\"",
    )}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob(
      [csv],
      { type: "text/csv;charset=utf-8;" },
    ));
    const a = document.createElement("a");
    a.href = url;
    a.download = `trips_${format(
      new Date(),
      "yyyy-MM-dd",
    )}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${filtered.length} row${filtered.length === 1 ? "" : "s"}`);
  };

  return (
    <>
      <PageHeader
        title="Trips"
        description="Every journey your vehicles have made from a start point to a destination, worked out from the tracker's positions."
      />
      <div className="mt-3 space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Stat
            icon={Route}
            label="Trips"
            value={loading ? null : `${filtered.length}`}
          />
          <Stat
            icon={Truck}
            label="In progress"
            value={loading ? null : `${filtered.filter(t => t.status === "active").length}`}
          />
          <Stat
            icon={CircleCheckBig}
            label="Completed"
            value={loading ? null : `${filtered.filter(t => t.status === "completed").length}`}
          />
          <Stat
            icon={Gauge}
            label="Distance"
            value={loading ? null : `${Math.round(totalKm).toLocaleString()} km`}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={rangeKey}
            onValueChange={setRangeKey}
          >
            <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              {RANGES.map(r => (
                <SelectItem
                  key={r.key}
                  value={r.key}
                >
                  {r.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={vehicleFilter}
            onValueChange={setVehicleFilter}
          >
            <SelectTrigger className="w-[200px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All vehicles</SelectItem>
              {vehicles.map(v => (
                <SelectItem
                  key={v.id}
                  value={v.id}
                >
                  {label(v.id)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={statusFilter}
            onValueChange={setStatusFilter}
          >
            <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="active">In progress</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
            </SelectContent>
          </Select>
          <Button
            variant="outline"
            size="sm"
            className="ml-auto"
            onClick={handleExport}
          >
            <Download className="mr-1.5 h-4 w-4" />
            Export
          </Button>
        </div>

        <div className={`${CARD_CLASS} overflow-x-auto`}>
          <table className="w-full caption-bottom">
            <thead className="border-b">
              <tr>
                {[
                  "Vehicle",
                  "Start point",
                  "Destination",
                  "Distance",
                  "Average speed",
                  "Max speed",
                  "Duration",
                  "Status",
                  "Started",
                  "Ended",
                ].map(c => (
                  <th
                    key={c}
                    className={TH_CLASS}
                  >
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map(t => (
                <tr
                  key={`${t.vehicle_id}-${t.started_at}`}
                  className="border-b transition-colors hover:bg-muted/50"
                >
                  <td className={TD_CLASS}>{label(t.vehicle_id)}</td>
                  {[
                    t.start,
                    t.end,
                  ].map((p, i) => (
                    <td
                      key={i === 0 ? "start" : "end"}
                      className={TD_CLASS}
                    >
                      <span
                        className="inline-flex items-start gap-1"
                        title={tripCoordinates(p)}
                      >
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                        <span className="flex flex-col">
                          <span>{tripPlaceName(p)}</span>
                          {p.place?.trim() && <span className="text-xs text-muted-foreground">{tripCoordinates(p)}</span>}
                        </span>
                      </span>
                    </td>
                  ))}
                  <td className={TD_CLASS}>{`${t.distance_km} km`}</td>
                  <td className={TD_CLASS}>{t.status === "active" ? IN_PROGRESS_SPEED : t.avg_speed_kph != null ? `${t.avg_speed_kph} km/h` : "-"}</td>
                  <td className={TD_CLASS}>{t.max_speed_kph != null ? `${t.max_speed_kph} km/h` : "-"}</td>
                  <td className={TD_CLASS}>{duration(t.duration_minutes)}</td>
                  <td className={TD_CLASS}>
                    <span className={t.status === "active" ? "text-primary" : "text-success"}>{t.status === "active" ? "In progress" : "Completed"}</span>
                  </td>
                  <td className={TD_CLASS}>{when(t.started_at)}</td>
                  <td className={TD_CLASS}>{t.status === "active" ? "-" : when(t.ended_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {(loading || tripsQuery.isError || !filtered.length) && (
            <div className="flex flex-col items-center gap-2 p-8 text-sm text-muted-foreground">
              {loading
                ? "Loading trips..."
                : tripsQuery.isError
                  ? (
                      <>
                        Couldn't load your trips.
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void tripsQuery.refetch()}
                        >
                          Retry
                        </Button>
                      </>
                    )
                  : !vehicles.length
                      ? "No vehicles yet. Trips appear once a tracker is fitted and your vehicle moves."
                      : "No trips in this period. Trips appear once your vehicle moves."}
            </div>
          )}
          {!!tripsQuery.data?.truncated.length && (
            <p className="px-4 pb-4 text-xs text-warning">Some vehicles recorded too many positions in this period; their newest trips may be missing. Pick a shorter period.</p>
          )}
        </div>
      </div>
    </>
  );
}
