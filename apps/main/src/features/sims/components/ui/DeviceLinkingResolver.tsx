import type { ColumnDef } from "@tanstack/react-table";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle,
  HardDrive,
  Link,
  Loader2,
  RefreshCw,
  SkipForward,
  Smartphone,
  Unlink,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import {
  Card, CardContent, CardHeader, CardTitle,
} from "@/components/shadcn/card";
import { DataTable } from "@/components/shadcn/data-table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import { ScrollArea } from "@/components/shadcn/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn/select";

type DeviceLinkingException = {
  row_index: number;
  device_name: string;
  imei: string;
  reason: string;
  type: string;
};

type UnlinkedSIM = {
  id: string;
  iccid: string;
  msisdn: string;
  status: string;
};

type UnlinkedDevice = {
  id: string;
  imei: string;
  model: string | null;
  device_name: string;
  from_mapping: boolean;
};

type ManualLink = {
  sim_id: string;
  device_id: string;
  sim_iccid: string;
  device_imei: string;
};

type DeviceLinkingResolverProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  batchId: string;
  tenantId: string;
  exceptions: DeviceLinkingException[];
  onResolved: () => void;
};

export function DeviceLinkingResolver({
  open,
  onOpenChange,
  batchId: _batchId,
  tenantId: _tenantId,
  exceptions,
  onResolved: _onResolved,
}: DeviceLinkingResolverProps) {
  const [saving] = useState(false);
  const [unlinkedSims] = useState<UnlinkedSIM[]>([]);
  const [unlinkedDevices] = useState<UnlinkedDevice[]>([]);
  const [
    manualLinks,
    setManualLinks,
  ] = useState<ManualLink[]>([]);
  const [
    skippedExceptions,
    setSkippedExceptions,
  ] = useState<number[]>([]);

  const handleLinkSelection = (simId: string, deviceId: string) => {
    const filtered = manualLinks.filter(
      l => l.sim_id !== simId && l.device_id !== deviceId,
    );

    if (deviceId && deviceId !== "none") {
      const sim = unlinkedSims.find(s => s.id === simId);
      const device = unlinkedDevices.find(d => d.id === deviceId);

      if (sim && device) {
        filtered.push({
          sim_id: simId,
          device_id: deviceId,
          sim_iccid: sim.iccid,
          device_imei: device.imei,
        });
      }
    }

    setManualLinks(filtered);
  };

  const handleSkipException = (rowIndex: number) => {
    if (skippedExceptions.includes(rowIndex)) {
      setSkippedExceptions(skippedExceptions.filter(i => i !== rowIndex));
    }
    else {
      setSkippedExceptions([
        ...skippedExceptions,
        rowIndex,
      ]);
    }
  };

  const handleAutoLink = () => {
    toast.info("Coming soon");
  };

  const handleSaveLinks = async () => {
    toast.info("Coming soon");
  };

  const getSelectedDevice = (simId: string) => {
    const link = manualLinks.find(l => l.sim_id === simId);
    return link?.device_id || "none";
  };

  const isDeviceUsed = (deviceId: string, excludeSimId?: string) => {
    return manualLinks.some(l => l.device_id === deviceId && l.sim_id !== excludeSimId);
  };

  const simColumns: ColumnDef<UnlinkedSIM>[] = [
    {
      id: "iccid",
      header: "SIM (ICCID)",
      meta: { className: "font-mono text-xs" },
      cell: ({ row }) => row.original.iccid ? `...${row.original.iccid.slice(-10)}` : "Not read yet",
    },
    {
      accessorKey: "msisdn",
      header: "MSISDN",
      meta: { className: "font-mono text-xs" },
    },
    {
      id: "arrow",
      header: "",
      enableSorting: false,
      meta: { className: "w-8" },
      cell: () => <ArrowRight className="h-4 w-4 text-muted-foreground" />,
    },
    {
      id: "device",
      header: "Link to Device",
      enableSorting: false,
      cell: ({ row }) => {
        const sim = row.original;
        return (
          <Select
            value={getSelectedDevice(sim.id)}
            onValueChange={value => handleLinkSelection(
              sim.id,
              value,
            )}
          >
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="Select device..." />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">-- No link --</SelectItem>
              {unlinkedDevices.map(device => (
                <SelectItem
                  key={device.id}
                  value={device.id}
                  disabled={isDeviceUsed(
                    device.id,
                    sim.id,
                  )}
                >
                  <span className="flex items-center gap-2">
                    {device.device_name}
                    <span className="text-xs text-muted-foreground">
                      (
                      {device.imei.slice(-6)}
                      )
                    </span>
                    {device.id.startsWith("pending_") && (
                      <Badge
                        variant="outline"
                        className="text-xs"
                      >
                        New
                      </Badge>
                    )}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        );
      },
    },
    {
      id: "status",
      header: "Status",
      enableSorting: false,
      cell: ({ row }) => (getSelectedDevice(row.original.id) !== "none"
        ? (
            <Badge className="bg-success/10 text-success">
              <Link className="h-3 w-3 mr-1" />
              Linked
            </Badge>
          )
        : (
            <Badge
              variant="outline"
              className="text-muted-foreground"
            >
              <Unlink className="h-3 w-3 mr-1" />
              Unlinked
            </Badge>
          )),
    },
  ];

  const exceptionColumns: ColumnDef<DeviceLinkingException>[] = [
    {
      accessorKey: "device_name",
      header: "Device",
      meta: { className: "text-xs" },
    },
    {
      id: "imei",
      header: "IMEI",
      meta: { className: "font-mono text-xs" },
      cell: ({ row }) => row.original.imei || "-",
    },
    {
      accessorKey: "reason",
      header: "Issue",
      meta: { className: "text-xs text-destructive" },
    },
    {
      id: "action",
      header: "Action",
      enableSorting: false,
      meta: { className: "text-right" },
      cell: ({ row }) => {
        const skipped = skippedExceptions.includes(row.original.row_index);
        return (
          <Button
            size="sm"
            variant={skipped ? "secondary" : "outline"}
            onClick={() => handleSkipException(row.original.row_index)}
          >
            {skipped
              ? (
                  <>
                    <CheckCircle className="h-3 w-3 mr-1" />
                    Skipped
                  </>
                )
              : (
                  <>
                    <SkipForward className="h-3 w-3 mr-1" />
                    Skip
                  </>
                )}
          </Button>
        );
      },
    },
  ];

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
    >
      <DialogContent className="max-w-4xl max-h-[85vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Link className="h-5 w-5" />
            Resolve Device Linking
          </DialogTitle>
          <DialogDescription>
            Manually pair unlinked SIMs with devices or skip exceptions
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-hidden space-y-4">
          {/* Summary */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Card>
              <CardHeader className="py-3">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Smartphone className="h-4 w-4 text-primary" />
                  Unlinked SIMs
                </CardTitle>
              </CardHeader>
              <CardContent className="py-2">
                <p className="text-2xl font-bold">{unlinkedSims.length}</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="py-3">
                <CardTitle className="text-sm flex items-center gap-2">
                  <HardDrive className="h-4 w-4 text-muted-foreground" />
                  Available Devices
                </CardTitle>
              </CardHeader>
              <CardContent className="py-2">
                <p className="text-2xl font-bold">{unlinkedDevices.length}</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="py-3">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Link className="h-4 w-4 text-success" />
                  Pending Links
                </CardTitle>
              </CardHeader>
              <CardContent className="py-2">
                <p className="text-2xl font-bold text-success">{manualLinks.length}</p>
              </CardContent>
            </Card>
          </div>

          {/* Auto-link button */}
          <div className="flex justify-end">
            <Button
              variant="outline"
              size="sm"
              onClick={handleAutoLink}
              disabled={unlinkedSims.length === 0 || unlinkedDevices.length === 0}
            >
              <RefreshCw className="h-4 w-4 mr-2" />
              Auto-Link Available
            </Button>
          </div>

          {/* Manual Linking Table */}
          <ScrollArea className="h-[300px] border rounded-md">
            <DataTable
              columns={simColumns}
              data={unlinkedSims}
              emptyState={(
                <>
                  <CheckCircle className="h-8 w-8 mx-auto mb-2 text-success" />
                  All SIMs are linked to devices
                </>
              )}
            />
          </ScrollArea>

          {/* Exceptions that can be skipped */}
          {exceptions.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-warning" />
                Exceptions (
                {exceptions.length}
                )
              </p>
              <ScrollArea className="h-[120px] border border-warning/30 rounded-md bg-warning/5">
                <DataTable
                  columns={exceptionColumns}
                  data={exceptions}
                  rowClassName={ex => (skippedExceptions.includes(ex.row_index) ? "opacity-50" : "")}
                />
              </ScrollArea>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSaveLinks}
            disabled={saving || (manualLinks.length === 0 && skippedExceptions.length === 0)}
          >
            {saving
              ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                )
              : (
                  <CheckCircle className="h-4 w-4 mr-2" />
                )}
            Save
            {" "}
            {manualLinks.length > 0 && `(${manualLinks.length} links)`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
