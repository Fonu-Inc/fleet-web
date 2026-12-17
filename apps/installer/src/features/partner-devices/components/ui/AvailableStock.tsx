import type {
  PartnerStockCounts, PartnerUnitsQuery, PartnerUnitState,
} from "@truckmoov/api/auth/device-partner";
import type {
  FilterField, FilterValues,
} from "@/components/shadcn/table-toolbar";
import type { DeviceModel } from "@/shared/utils/partnerDemoSeed";
import { useQuery } from "@tanstack/react-query";
import {
  partnerRequests,
  partnerStockQueryOptions,
  partnerUnitsQueryOptions,
  useMarkPartnerUnitFaulty,
} from "@truckmoov/api/auth/device-partner";
import { formatDayMonthYearTime } from "@truckmoov/app-core/utils/time-utils";
import { useServerPagination } from "@truckmoov/reusables/hooks/useServerPagination";
import {
  Boxes,
  Clock,
  Ellipsis,
  Layers,
  Lock,
  Package,
  TriangleAlert,
  Truck,
  Warehouse,
  XCircle,
} from "lucide-react";
import {
  useMemo, useState,
} from "react";
import { useSearchParams } from "react-router";
import { toast } from "sonner";

import { Button } from "@/components/shadcn/button";
import { PaginationBar } from "@/components/shadcn/data-table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/shadcn/dropdown-menu";
import { ExportButton } from "@/components/shadcn/export-button";
import { Label } from "@/components/shadcn/label";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/shadcn/table";
import { TableToolbar } from "@/components/shadcn/table-toolbar";
import { Textarea } from "@/components/shadcn/textarea";
import { allPages } from "@/features/partner-devices/utils/assignedDevices";

import { useDebouncedValue } from "@/features/partner-devices/utils/useDebouncedValue";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/shared/components/ui/Card";
import { IconCell } from "@/shared/components/ui/IconCell";
import { KpiTile } from "@/shared/components/ui/KpiTile";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import {
  toStockDevice, UNIT_STATUS, usePartnerStore,
} from "@/shared/stores/partnerStore";
import {
  canMarkFaulty, stockAddedAt,
} from "@/shared/utils/inventory";

const UNIT_STATES = Object.keys(UNIT_STATUS) as PartnerUnitState[];
const NO_COUNTS: PartnerStockCounts = {
  pending: 0, available: 0, held: 0, deployed: 0, unavailable: 0, rejected: 0,
};

function ModelName({ model }: { model?: DeviceModel }) {
  if (!model)
    return <span className="text-muted-foreground">Unknown model</span>;
  return (
    <div>
      <p className="font-medium">{model.manufacturer}</p>
      <p className="text-xs text-muted-foreground">{model.model}</p>
    </div>
  );
}

const filterValue = (values: FilterValues, key: string) => (values[key]?.enabled && values[key].value ? values[key].value : undefined);

/** Devices → Stock → Available Stock: KPIs and Stock List. */
export function AvailableStock() {
  const models = usePartnerStore(s => s.models);
  const stock = useQuery(partnerStockQueryOptions()).data;
  const totals = stock?.totals ?? NO_COUNTS;
  const markFaulty = useMarkPartnerUnitFaulty();

  const modelsById = useMemo(
    () => new Map(models.map(m => [
      m.id,
      m,
    ])),
    [models],
  );

  // Stock List, searched from the header with ?search=
  const [params] = useSearchParams();
  const paramSearch = params.get("search") ?? "";
  const [
    seededFrom,
    setSeededFrom,
  ] = useState(paramSearch);
  const [
    searchInput,
    setSearchInput,
  ] = useState(paramSearch);
  if (paramSearch !== seededFrom) {
    setSeededFrom(paramSearch);
    setSearchInput(paramSearch);
  }
  const search = useDebouncedValue(searchInput.trim());
  const [
    status,
    setStatus,
  ] = useState("all");
  const [
    filters,
    setFilters,
  ] = useState<FilterValues>({});
  const modelFilter = filterValue(
    filters,
    "model",
  );
  const typeFilter = filterValue(
    filters,
    "type",
  );
  const unitQuery: PartnerUnitsQuery = {
    search: search || undefined,
    state: status === "all" ? undefined : status as PartnerUnitState,
    modelId: modelFilter,
    deviceType: typeFilter,
  };
  const {
    page, pageSize, pagination,
  } = useServerPagination([unitQuery]);
  const units = useQuery(partnerUnitsQueryOptions({
    ...unitQuery, page, limit: pageSize,
  }));
  const devices = (units.data?.items ?? []).map(toStockDevice);
  const deviceFilterFields: FilterField[] = [
    {
      type: "select",
      key: "model",
      label: "Device Model",
      options: models.map(m => ({
        value: m.id,
        label: `${m.manufacturer} ${m.model}`,
      })),
    },
    {
      type: "select",
      key: "type",
      label: "Device Type",
      options: [...new Set(models.map(m => m.deviceType).filter(Boolean))].map(t => ({
        value: t,
        label: t,
      })),
    },
  ];

  // Dialogs
  const [
    faultyImei,
    setFaultyImei,
  ] = useState<string | null>(null);
  const [
    faultReason,
    setFaultReason,
  ] = useState("");
  const kpis = [
    {
      title: "Total Devices in Stock",
      value: totals.available + totals.held,
      icon: Boxes,
    },
    {
      title: "In Stock",
      value: totals.available,
      icon: Warehouse,
      variant: "success" as const,
    },
    {
      title: "Reserved",
      value: totals.held,
      icon: Lock,
    },
    {
      title: "Pending Approval",
      value: totals.pending,
      icon: Clock,
      variant: "warning" as const,
    },
    {
      title: "With Customers",
      value: totals.deployed,
      icon: Truck,
      variant: "success" as const,
    },
    {
      title: "Unavailable",
      value: totals.unavailable,
      icon: TriangleAlert,
      variant: "warning" as const,
    },
    {
      title: "Rejected",
      value: totals.rejected,
      icon: XCircle,
      variant: "warning" as const,
    },
    {
      title: "Total Device Models",
      value: models.length,
      icon: Layers,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 xl:grid-cols-4">
        {kpis.map(k => (
          <KpiTile
            key={k.title}
            {...k}
          />
        ))}
      </div>

      <Card>
        <CardHeader className="space-y-3 pb-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Warehouse className="h-5 w-5 text-primary" />
                Stock List
              </CardTitle>
              <CardDescription>Every device you uploaded, one row per device.</CardDescription>
            </div>
            <ExportButton
              rows={devices}
              loadRows={() => allPages(n => partnerRequests.units({
                ...unitQuery, page: n, limit: 100,
              })).then(items => items.map(toStockDevice))}
              filename="device-stock"
              label="Export Data"
              columns={[
                {
                  header: "Brand Name",
                  accessor: d => modelsById.get(d.modelId)?.brand ?? "",
                },
                {
                  header: "Manufacturer",
                  accessor: d => modelsById.get(d.modelId)?.manufacturer ?? "",
                },
                {
                  header: "Model",
                  accessor: d => modelsById.get(d.modelId)?.model ?? "",
                },
                {
                  header: "IMEI Number",
                  accessor: d => d.imei,
                },
                {
                  header: "Device Type",
                  accessor: d => modelsById.get(d.modelId)?.deviceType ?? "",
                },
                {
                  header: "Status",
                  accessor: d => d.status,
                },
                {
                  header: "Date Added",
                  accessor: d => formatDayMonthYearTime(stockAddedAt(d)),
                },
              ]}
            />
          </div>
          <TableToolbar
            search={searchInput}
            onSearchChange={setSearchInput}
            searchPlaceholder="Search by IMEI, brand or model..."
            status={status}
            onStatusChange={setStatus}
            statusOptions={UNIT_STATES.map(s => ({
              value: s,
              label: UNIT_STATUS[s],
            }))}
            filterEntity="devices"
            filterFields={deviceFilterFields}
            filterValues={filters}
            onFiltersApply={setFilters}
          />
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Brand Name</TableHead>
                  <TableHead>Manufacturer / Model</TableHead>
                  <TableHead>IMEI Number</TableHead>
                  <TableHead>Device Type</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date Added</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {!devices.length && (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="py-10 text-center text-muted-foreground"
                    >
                      {units.isLoading
                        ? "Loading devices…"
                        : units.isError
                          ? "Devices could not be loaded."
                          : search || status !== "all" || modelFilter || typeFilter ? "No devices match your search or filters." : "No devices yet. Use Add Stock to upload your first devices."}
                    </TableCell>
                  </TableRow>
                )}
                {devices.map((d) => {
                  const m = modelsById.get(d.modelId);
                  return (
                    <TableRow key={d.imei}>
                      <IconCell
                        icon={Package}
                        className="font-medium"
                      >
                        {m?.brand || "-"}
                      </IconCell>
                      <TableCell><ModelName model={m} /></TableCell>
                      <TableCell className="font-mono text-xs">{d.imei}</TableCell>
                      <TableCell>{m?.deviceType || "-"}</TableCell>
                      <TableCell>
                        <div className="flex flex-col items-start gap-0.5">
                          <StatusBadge value={d.status} />
                          {d.faultReason && <span className="max-w-56 text-xs text-muted-foreground">{d.faultReason}</span>}
                        </div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{formatDayMonthYearTime(stockAddedAt(d))}</TableCell>
                      <TableCell className="text-right">
                        {canMarkFaulty(d)
                          ? (
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8"
                                    aria-label={`Actions for ${d.imei}`}
                                  >
                                    <Ellipsis className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem onClick={() => {
                                    setFaultyImei(d.imei);
                                    setFaultReason("");
                                  }}
                                  >
                                    <TriangleAlert className="mr-2 h-4 w-4" />
                                    Mark Faulty
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            )
                          : <span className="text-muted-foreground">-</span>}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
          <PaginationBar pagination={pagination(units.data?.total ?? 0)} />
        </CardContent>
      </Card>

      <Dialog
        open={!!faultyImei}
        onOpenChange={open => !open && setFaultyImei(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Mark Device as Faulty</DialogTitle>
            <DialogDescription>
              Device
              {" "}
              {faultyImei}
              {" "}
              will be moved to Unavailable and can no longer be offered to customers.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="stock-fault-reason">Reason (Required)</Label>
            <Textarea
              id="stock-fault-reason"
              value={faultReason}
              maxLength={500}
              onChange={e => setFaultReason(e.target.value)}
              placeholder="Describe what is wrong with the device (at least 3 characters)"
            />
            <p className="text-xs text-muted-foreground">{`${faultReason.trim().length}/500`}</p>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setFaultyImei(null)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={faultReason.trim().length < 3 || markFaulty.isPending}
              onClick={() => {
                if (!faultyImei)
                  return;
                markFaulty.mutate(
                  {
                    imei: faultyImei, reason: faultReason.trim(),
                  },
                  {
                    onSuccess: () => {
                      toast.success("Device marked as faulty.");
                      setFaultyImei(null);
                    },
                    onError: error => toast.error(error.message),
                  },
                );
              }}
            >
              Mark Faulty
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
