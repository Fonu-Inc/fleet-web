import type {
  FilterField, FilterValues,
} from "@/components/shadcn/table-toolbar";
import type { ModelRow } from "@/features/partner-devices/utils/deviceModels";
import type {
  DeviceModel, StockDevice,
} from "@/shared/utils/partnerDemoSeed";
import {
  formatDayMonthYearTime, toDateParam,
} from "@truckmoov/app-core/utils/time-utils";
import {
  Boxes,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Ellipsis,
  Eye,
  Layers,
  Lock,
  Package,
  Trash2,
  TriangleAlert,
  Warehouse,
} from "lucide-react";
import {
  useMemo, useState,
} from "react";
import { toast } from "sonner";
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
import { ModelDetailsDialog } from "@/features/partner-devices/components/ui/ModelDetailsDialog";
import {
  MODEL_STATUS_FILTERS, modelRows, modelStatusLabel,
} from "@/features/partner-devices/utils/deviceModels";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/shared/components/ui/Card";
import { IconCell } from "@/shared/components/ui/IconCell";
import { KpiTile } from "@/shared/components/ui/KpiTile";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { usePartnerStore } from "@/shared/stores/partnerStore";
import {
  canMarkFaulty,
  isListedStock,
  modelDeleteBlocker,
  STOCK_LIST_STATUSES,
  stockAddedAt,
  stockSummary,
} from "@/shared/utils/inventory";

const PAGE_SIZE = 10;

function Pager({
  page, total, onPage,
}: {
  page: number;
  total: number;
  onPage: (page: number) => void;
}) {
  const pages = Math.max(
    1,
    Math.ceil(total / PAGE_SIZE),
  );
  if (!total)
    return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-4 text-sm text-muted-foreground">
      <span>
        Showing
        {" "}
        {(page - 1) * PAGE_SIZE + 1}
        -
        {Math.min(
          page * PAGE_SIZE,
          total,
        )}
        {" "}
        of
        {" "}
        {total}
      </span>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        >
          <ChevronLeft className="mr-1 h-4 w-4" />
          Previous
        </Button>
        <span>
          Page
          {" "}
          {page}
          {" "}
          of
          {" "}
          {pages}
        </span>
        <Button
          variant="outline"
          size="sm"
          disabled={page >= pages}
          onClick={() => onPage(page + 1)}
        >
          Next
          <ChevronRight className="ml-1 h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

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

function pageOf<T,>(rows: T[], page: number) {
  return rows.slice(
    (page - 1) * PAGE_SIZE,
    page * PAGE_SIZE,
  );
}
function clampPage(page: number, total: number) {
  return Math.min(
    page,
    Math.max(
      1,
      Math.ceil(total / PAGE_SIZE),
    ),
  );
}
const filterValue = (values: FilterValues, key: string) => (values[key]?.enabled && values[key].value ? values[key].value : undefined);

/** Devices → Stock → Available Stock: KPIs, Stock by Model and Stock List. */
export function AvailableStock({ onEditModel }: { onEditModel: (model: DeviceModel) => void }) {
  const stock = usePartnerStore(s => s.stock);
  const models = usePartnerStore(s => s.models);
  const waitlist = usePartnerStore(s => s.waitlist);
  const installations = usePartnerStore(s => s.installations);
  const markFaulty = usePartnerStore(s => s.markFaulty);
  const deleteModel = usePartnerStore(s => s.deleteModel);

  const held = useMemo(
    () => stock.filter(isListedStock),
    [stock],
  );
  const modelsById = useMemo(
    () => new Map(models.map(m => [
      m.id,
      m,
    ])),
    [models],
  );
  const summary = stockSummary(
    held,
    models,
  );

  // Stock List
  const [
    search,
    setSearch,
  ] = useState("");
  const [
    status,
    setStatus,
  ] = useState("all");
  const [
    filters,
    setFilters,
  ] = useState<FilterValues>({});
  const [
    page,
    setPage,
  ] = useState(1);
  const modelFilter = filterValue(
    filters,
    "model",
  );
  const typeFilter = filterValue(
    filters,
    "type",
  );
  const deviceText = (d: StockDevice) => {
    const m = modelsById.get(d.modelId);
    return `${d.imei} ${m?.brand ?? ""} ${m?.manufacturer ?? ""} ${m?.model ?? ""} ${m?.deviceType ?? ""}`.toLowerCase();
  };
  const devices = held.filter(d => (!modelFilter || d.modelId === modelFilter)
    && (!typeFilter || modelsById.get(d.modelId)?.deviceType === typeFilter)
    && (status === "all" || d.status === status)
    && deviceText(d).includes(search.trim().toLowerCase()));
  const devicePage = clampPage(
    page,
    devices.length,
  );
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

  // Stock by Model
  const [
    modelSearch,
    setModelSearch,
  ] = useState("");
  const [
    modelStatus,
    setModelStatus,
  ] = useState("all");
  const [
    modelFilters,
    setModelFilters,
  ] = useState<FilterValues>({});
  const [
    modelPage,
    setModelPage,
  ] = useState(1);
  const added = modelFilters.added?.enabled ? modelFilters.added : undefined;
  const rowDate = (r: ModelRow) => (r.device ? stockAddedAt(r.device) : r.model.addedAt);
  const rows = modelRows(
    models,
    held,
  ).filter((r) => {
    const day = toDateParam(rowDate(r));
    return (modelStatus === "all" || modelStatusLabel(r.model.status) === modelStatus)
      && `${r.device?.imei ?? ""} ${r.model.brand} ${r.model.manufacturer} ${r.model.model} ${r.model.deviceType}`.toLowerCase().includes(modelSearch.trim().toLowerCase())
      && (!added?.dateFrom || day >= added.dateFrom)
      && (!added?.dateTo || day <= added.dateTo);
  });
  const rowsPage = clampPage(
    modelPage,
    rows.length,
  );

  // Dialogs
  const [
    viewingId,
    setViewingId,
  ] = useState<string | null>(null);
  const [
    deletingId,
    setDeletingId,
  ] = useState<string | null>(null);
  const [
    faultyImei,
    setFaultyImei,
  ] = useState<string | null>(null);
  const [
    faultReason,
    setFaultReason,
  ] = useState("");
  const deleting = deletingId ? modelsById.get(deletingId) : undefined;
  const deleteBlocker = deleting ? modelDeleteBlocker(
    deleting.id,
    stock,
    waitlist,
    installations,
  ) : null;

  const confirmDelete = async () => {
    if (!deleting)
      return;
    const result = await deleteModel(deleting.id);
    if (!result.ok) {
      toast.error(result.error);
    }
    else {
      toast.success(`${deleting.manufacturer} ${deleting.model} was deleted.`);
      setViewingId(null);
    }
    setDeletingId(null);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <KpiTile
          title="Total Devices"
          value={summary.total}
          icon={Boxes}
        />
        <KpiTile
          title="In Stock"
          value={summary.inStock}
          icon={Warehouse}
          variant="success"
        />
        <KpiTile
          title="Reserved"
          value={summary.reserved}
          icon={Lock}
        />
        <KpiTile
          title="Faulty"
          value={summary.faulty}
          icon={TriangleAlert}
          variant="warning"
        />
        <KpiTile
          title="Total Device Models"
          value={summary.models}
          icon={Layers}
        />
      </div>

      <Card>
        <CardHeader className="space-y-3 pb-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Boxes className="h-5 w-5 text-primary" />
                Stock by Model
              </CardTitle>
              <CardDescription>Your devices grouped under their registered device model.</CardDescription>
            </div>
            <ExportButton
              rows={rows}
              filename="stock-by-model"
              label="Export Data"
              columns={[
                {
                  header: "Brand Name",
                  accessor: r => r.model.brand,
                },
                {
                  header: "Manufacturer",
                  accessor: r => r.model.manufacturer,
                },
                {
                  header: "Model",
                  accessor: r => r.model.model,
                },
                {
                  header: "IMEI Number",
                  accessor: r => r.device?.imei ?? "",
                },
                {
                  header: "Device Type",
                  accessor: r => r.model.deviceType,
                },
                {
                  header: "Status",
                  accessor: r => modelStatusLabel(r.model.status),
                },
                {
                  header: "Date Added",
                  accessor: r => formatDayMonthYearTime(rowDate(r)),
                },
              ]}
            />
          </div>
          <TableToolbar
            search={modelSearch}
            onSearchChange={(v) => {
              setModelSearch(v);
              setModelPage(1);
            }}
            searchPlaceholder="Search IMEI, brand, manufacturer or model..."
            status={modelStatus}
            onStatusChange={(v) => {
              setModelStatus(v);
              setModelPage(1);
            }}
            statusOptions={MODEL_STATUS_FILTERS.map(s => ({
              value: s,
              label: s,
            }))}
            filterEntity="models"
            filterFields={[
              {
                type: "daterange",
                key: "added",
                label: "Date Added",
              },
            ]}
            filterValues={modelFilters}
            onFiltersApply={(v) => {
              setModelFilters(v);
              setModelPage(1);
            }}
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
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {!rows.length && (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="py-10 text-center text-muted-foreground"
                    >
                      {models.length ? "No models match your search." : "No device models yet. Use Add Device Model to register your first model."}
                    </TableCell>
                  </TableRow>
                )}
                {pageOf(
                  rows,
                  rowsPage,
                ).map(r => (
                  <TableRow key={r.device ? r.device.imei : r.model.id}>
                    <IconCell
                      icon={Cpu}
                      className="font-medium"
                    >
                      {r.model.brand || "-"}
                    </IconCell>
                    <TableCell><ModelName model={r.model} /></TableCell>
                    <TableCell className="font-mono text-xs">
                      {r.device ? r.device.imei : <span className="font-sans text-sm text-muted-foreground">No devices yet</span>}
                    </TableCell>
                    <TableCell>{r.model.deviceType || "-"}</TableCell>
                    <TableCell>
                      <div className="flex flex-col items-start gap-1">
                        <StatusBadge value={modelStatusLabel(r.model.status)} />
                        {r.model.pendingRevision && (
                          <span className="text-xs text-warning">
                            v
                            {r.model.pendingRevision.version}
                            {" "}
                            awaiting approval
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">{formatDayMonthYearTime(rowDate(r))}</TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            aria-label={`Actions for ${r.model.manufacturer} ${r.model.model}`}
                            title="Model actions"
                          >
                            <Ellipsis className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onSelect={() => setViewingId(r.model.id)}>
                            <Eye className="mr-2 h-4 w-4" />
                            View Details
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="text-destructive focus:text-destructive"
                            onSelect={() => setDeletingId(r.model.id)}
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete Model
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <Pager
            page={rowsPage}
            total={rows.length}
            onPage={setModelPage}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="space-y-3 pb-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Warehouse className="h-5 w-5 text-primary" />
                Stock List
              </CardTitle>
              <CardDescription>Every physical device in your inventory, one row per device.</CardDescription>
            </div>
            <ExportButton
              rows={devices}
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
            search={search}
            onSearchChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
            searchPlaceholder="Search IMEI, brand, manufacturer or model..."
            status={status}
            onStatusChange={(v) => {
              setStatus(v);
              setPage(1);
            }}
            statusOptions={STOCK_LIST_STATUSES.map(s => ({
              value: s,
              label: s,
            }))}
            filterEntity="devices"
            filterFields={deviceFilterFields}
            filterValues={filters}
            onFiltersApply={(v) => {
              setFilters(v);
              setPage(1);
            }}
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
                      {held.length ? "No devices match your search or filters." : "No devices yet. Use Add Stock to upload your first devices."}
                    </TableCell>
                  </TableRow>
                )}
                {pageOf(
                  devices,
                  devicePage,
                ).map((d) => {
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
          <Pager
            page={devicePage}
            total={devices.length}
            onPage={setPage}
          />
        </CardContent>
      </Card>

      <ModelDetailsDialog
        model={viewingId ? modelsById.get(viewingId) ?? null : null}
        onOpenChange={open => !open && setViewingId(null)}
        onEdit={(m) => {
          setViewingId(null);
          onEditModel(m);
        }}
      />

      <AlertDialog
        open={!!deleting}
        onOpenChange={open => !open && setDeletingId(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {deleteBlocker ? "This model cannot be deleted" : `Delete ${deleting?.manufacturer} ${deleting?.model}?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {deleteBlocker
                ? `${deleteBlocker} Remove these first, then delete the model.`
                : "This removes the device model from your catalogue. You will need to register it and have it approved again before adding stock for it. This cannot be undone."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            {deleteBlocker
              ? <AlertDialogCancel>Close</AlertDialogCancel>
              : (
                  <>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      onClick={confirmDelete}
                    >
                      Delete Model
                    </AlertDialogAction>
                  </>
                )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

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
              will be removed from available stock.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="stock-fault-reason">Reason (Required)</Label>
            <Textarea
              id="stock-fault-reason"
              value={faultReason}
              onChange={e => setFaultReason(e.target.value)}
              placeholder="Describe what is wrong with the device"
            />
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
              disabled={!faultReason.trim()}
              onClick={async () => {
                if (!faultyImei)
                  return;
                const result = await markFaulty(
                  faultyImei,
                  faultReason.trim(),
                );
                if (!result.ok)
                  toast.error(result.error);
                else
                  toast.success("Device marked as faulty.");
                setFaultyImei(null);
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
