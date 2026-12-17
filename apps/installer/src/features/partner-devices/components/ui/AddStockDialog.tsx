import type { CheckedStockRow } from "@/features/partner-devices/utils/stockCsv";
import {
  CircleCheck, Cpu, Download, LoaderCircle, TriangleAlert, Upload,
} from "lucide-react";
import {
  useRef, useState,
} from "react";
import { toast } from "sonner";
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
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/shadcn/table";
import {
  Tabs, TabsList, TabsTrigger,
} from "@/components/shadcn/tabs";
import {
  checkStockRows,
  parseStockCsv,
  STOCK_CSV_COLUMNS,
  stockErrorReport,
  stockTemplate,
} from "@/features/partner-devices/utils/stockCsv";
import { IconCell } from "@/shared/components/ui/IconCell";
import { usePartnerStore } from "@/shared/stores/partnerStore";
import { downloadCsv } from "@/shared/utils/csv";

type View = "all" | "valid" | "errors";

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

/** Add Stock: download the template, upload a CSV, review the checked rows, import the valid ones. */
export function AddStockDialog({
  open, onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const models = usePartnerStore(s => s.models);
  const stock = usePartnerStore(s => s.stock);
  const addStock = usePartnerStore(s => s.addStock);
  const [
    rows,
    setRows,
  ] = useState<CheckedStockRow[] | null>(null);
  const [
    fileName,
    setFileName,
  ] = useState("");
  const [
    checking,
    setChecking,
  ] = useState(false);
  const [
    fileError,
    setFileError,
  ] = useState("");
  const [
    view,
    setView,
  ] = useState<View>("all");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [
    dragging,
    setDragging,
  ] = useState(false);

  const clear = () => {
    setRows(null);
    setFileName("");
    setFileError("");
    setView("all");
  };

  const readFile = async (file: File | undefined) => {
    if (!file)
      return;
    setFileError("");
    if (!file.name.toLowerCase().endsWith(".csv")) {
      setFileError("This is not a CSV file. Download the template, fill it in and upload it as a .csv file.");
      return;
    }
    setChecking(true);
    try {
      const checked = checkStockRows(
        parseStockCsv(await file.text()),
        models,
        stock.map(d => d.imei),
      );
      if (!checked.length) {
        setFileError("This file has no device rows. Add one device per row under the template headings.");
        return;
      }
      setFileName(file.name);
      setRows(checked);
      setView(checked.some(r => r.errors.length) ? "all" : "valid");
    }
    catch {
      setFileError("This file could not be read. Please try again.");
    }
    finally {
      setChecking(false);
    }
  };

  const valid = rows?.filter(r => !r.errors.length && r.modelId) ?? [];
  const invalid = rows?.filter(r => r.errors.length) ?? [];
  const shown = view === "valid" ? valid : view === "errors" ? invalid : rows ?? [];

  const [
    importing,
    setImporting,
  ] = useState(false);
  const importValid = async () => {
    setImporting(true);
    const result = await addStock(valid.map(r => ({
      imei: r.imei,
      modelId: r.modelId!,
    })));
    setImporting(false);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    const {
      added, allocated,
    } = result;
    const notes = [
      invalid.length ? `${invalid.length} ${plural(
        invalid.length,
        "row was",
        "rows were",
      )} not imported.` : "",
      allocated > 0 ? `${allocated} ${plural(
        allocated,
        "device",
        "devices",
      )} offered to waiting customers.` : "",
    ].filter(Boolean).join(" ");
    toast.success(
      `${added} ${plural(
        added,
        "device",
        "devices",
      )} added to your stock.`,
      notes ? { description: notes } : undefined,
    );
    clear();
    onOpenChange(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next)
          clear();
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add Stock</DialogTitle>
          <DialogDescription>
            Upload the physical devices you want to add to your inventory. One file can hold devices of several models.
          </DialogDescription>
        </DialogHeader>
        {rows
          ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="min-w-0 truncate text-sm text-muted-foreground">
                    {fileName}
                    {" · "}
                    {rows.length}
                    {" "}
                    {plural(
                      rows.length,
                      "row",
                      "rows",
                    )}
                  </p>
                  <Tabs
                    value={view}
                    onValueChange={v => setView(v as View)}
                  >
                    <TabsList className="rounded-xl">
                      <TabsTrigger
                        value="all"
                        className="rounded-lg px-3.5"
                      >
                        All (
                        {rows.length}
                        )
                      </TabsTrigger>
                      <TabsTrigger
                        value="valid"
                        className="rounded-lg px-3.5"
                      >
                        Valid (
                        {valid.length}
                        )
                      </TabsTrigger>
                      <TabsTrigger
                        value="errors"
                        className="rounded-lg px-3.5"
                      >
                        Errors (
                        {invalid.length}
                        )
                      </TabsTrigger>
                    </TabsList>
                  </Tabs>
                </div>
                {!!invalid.length && (
                  <p className="rounded-xl bg-warning/10 p-3 text-sm text-warning">
                    {invalid.length}
                    {" "}
                    {plural(
                      invalid.length,
                      "row has",
                      "rows have",
                    )}
                    {" "}
                    errors and will not be imported. Download the error report, correct the rows and upload them again.
                  </p>
                )}
                <div className="max-h-72 overflow-y-auto rounded-xl border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Row</TableHead>
                        <TableHead>IMEI Number</TableHead>
                        <TableHead>Device Model</TableHead>
                        <TableHead>Result</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {!shown.length && (
                        <TableRow>
                          <TableCell
                            colSpan={4}
                            className="py-8 text-center text-muted-foreground"
                          >
                            {view === "valid" ? "No valid rows in this file." : "No rows with errors."}
                          </TableCell>
                        </TableRow>
                      )}
                      {shown.map(r => (
                        <TableRow
                          key={r.line}
                          className={r.errors.length ? "bg-destructive/5" : undefined}
                        >
                          <IconCell icon={Cpu}>{r.line}</IconCell>
                          <TableCell className={`font-mono text-xs ${r.errors.some(e => e.includes("IMEI")) ? "text-destructive" : ""}`}>
                            {r.imei || "Missing"}
                          </TableCell>
                          <TableCell className={r.errors.some(e => e.includes("Model")) ? "text-destructive" : undefined}>
                            {r.model || "Missing"}
                          </TableCell>
                          <TableCell>
                            {r.errors.length
                              ? <span className="text-xs font-medium text-destructive">{r.errors.join(", ")}</span>
                              : (
                                  <span className="inline-flex items-center gap-1 text-xs font-medium text-success">
                                    <CircleCheck className="h-4 w-4" />
                                    Valid
                                  </span>
                                )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
                <DialogFooter className="gap-2 sm:justify-between">
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      onClick={clear}
                    >
                      Upload Another File
                    </Button>
                    {!!invalid.length && (
                      <Button
                        variant="outline"
                        onClick={() => downloadCsv(
                          "device-stock-errors.csv",
                          stockErrorReport(invalid),
                        )}
                      >
                        <Download className="mr-1 h-4 w-4" />
                        Download Error Report
                      </Button>
                    )}
                  </div>
                  <Button
                    disabled={!valid.length || importing}
                    onClick={importValid}
                  >
                    Import
                    {" "}
                    {valid.length}
                    {" "}
                    Valid
                    {" "}
                    {plural(
                      valid.length,
                      "Device",
                      "Devices",
                    )}
                  </Button>
                </DialogFooter>
              </div>
            )
          : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4">
                  <div className="min-w-0 text-sm">
                    <p className="font-medium">1. Download the CSV template</p>
                    <p className="text-muted-foreground">
                      Columns:
                      {" "}
                      {STOCK_CSV_COLUMNS.join(", ")}
                      . SIM numbers are not needed.
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    onClick={() => downloadCsv(
                      "device-stock-template.csv",
                      stockTemplate(models.filter(m => m.status === "Approved")),
                    )}
                  >
                    <Download className="mr-1 h-4 w-4" />
                    Download Template
                  </Button>
                </div>
                <div className="space-y-2">
                  <p className="text-sm font-medium">2. Upload the completed file</p>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={checking}
                    onClick={() => fileInputRef.current?.click()}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (!checking)
                        setDragging(true);
                    }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragging(false);
                      if (!checking)
                        void readFile(e.dataTransfer.files[0]);
                    }}
                    className={`flex h-auto w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed p-8 text-sm hover:bg-muted/40 ${dragging ? "border-primary bg-primary/5" : ""}`}
                  >
                    {checking
                      ? <LoaderCircle className="h-6 w-6 animate-spin text-primary" />
                      : <Upload className="h-6 w-6 text-primary" />}
                    <span className="font-medium">{checking ? "Checking your file..." : dragging ? "Drop the file to upload" : "Upload CSV File"}</span>
                    <span className="whitespace-normal text-muted-foreground">Click or drag a CSV file here. One device per row, with its 15-digit IMEI and device model</span>
                  </Button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv,text/csv"
                    className="hidden"
                    aria-label="Stock CSV file"
                    onChange={(e) => {
                      void readFile(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                  {fileError && (
                    <p
                      role="alert"
                      className="flex items-start gap-2 rounded-xl bg-destructive/10 p-3 text-sm text-destructive"
                    >
                      <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
                      {fileError}
                    </p>
                  )}
                </div>
                <div className="rounded-xl bg-muted p-4 text-sm text-muted-foreground">
                  Each device is checked before it is added: the model must be registered and approved.
                </div>
              </div>
            )}
      </DialogContent>
    </Dialog>
  );
}
