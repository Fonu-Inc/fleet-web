import type {
  ManufacturerStockPreview, ManufacturerStockReceipt,
} from "@truckmoov/api/auth/manufacturer-stock";
import {
  previewManufacturerStock,
  uploadManufacturerStock,
} from "@truckmoov/api/auth/manufacturer-stock";
import {
  Download, FileUp, X,
} from "lucide-react";
import {
  useRef, useState,
} from "react";
import { Button } from "@/components/shadcn/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";

function errorMessage(error: unknown) {
  return typeof error === "object" && error !== null && "message" in error && typeof error.message === "string"
    ? error.message
    : "Could not process the CSV. Try again.";
}

export function ManufacturerStockDialog({
  open,
  onOpenChange,
  onImported,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImported: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [
    file,
    setFile,
  ] = useState<File | null>(null);
  const [
    preview,
    setPreview,
  ] = useState<ManufacturerStockPreview | null>(null);
  const [
    receipt,
    setReceipt,
  ] = useState<ManufacturerStockReceipt | null>(null);
  const [
    busy,
    setBusy,
  ] = useState(false);
  const [
    error,
    setError,
  ] = useState("");
  function choose(next: File | null) {
    setFile(null);
    setPreview(null);
    setError("");
    if (!next)
      return;
    if (!/\.csv$/i.test(next.name) || !next.size || next.size > 2 * 1024 * 1024) {
      setError("Choose a non-empty CSV file up to 2 MB.");
      return;
    }
    setFile(next);
  }
  function close(next: boolean) {
    if (busy)
      return;
    if (!next) {
      choose(null);
      setReceipt(null);
    }
    onOpenChange(next);
  }
  async function review() {
    if (!file || busy)
      return;
    setBusy(true);
    setError("");
    try {
      setPreview(await previewManufacturerStock(file));
    }
    catch (err) {
      setError(errorMessage(err));
    }
    finally {
      setBusy(false);
    }
  }
  async function upload() {
    if (!file || !preview?.canUpload || busy)
      return;
    setBusy(true);
    setError("");
    try {
      setReceipt(await uploadManufacturerStock(
        file,
        preview.fingerprint,
      ));
      onImported();
    }
    catch (err) {
      setPreview(null);
      setError(errorMessage(err));
    }
    finally {
      setBusy(false);
    }
  }
  return (
    <Dialog
      open={open}
      onOpenChange={close}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Add Manufacturer</DialogTitle>
          <DialogDescription>Add new models with their initial stock or restock existing models with a CSV.</DialogDescription>
        </DialogHeader>
        {receipt
          ? (
              <section
                aria-label="Upload receipt"
                className="space-y-3"
              >
                <p
                  className="font-medium text-success"
                  role="status"
                >
                  Upload complete
                </p>
                {receipt.groups.map(group => (
                  <div
                    key={JSON.stringify([
                      group.manufacturer,
                      group.model,
                    ])}
                    className="rounded-lg border p-3 text-sm"
                  >
                    <p className="font-medium">
                      {group.manufacturer}
                      {" "}
                      {group.model}
                    </p>
                    <p>
                      {group.added}
                      {" "}
                      added ·
                      {" "}
                      {group.skipped}
                      {" "}
                      skipped ·
                      {" "}
                      {group.held}
                      {" "}
                      held for waitlist ·
                      {" "}
                      {group.available}
                      {" "}
                      currently available
                    </p>
                  </div>
                ))}
              </section>
            )
          : preview
            ? (
                <section
                  aria-label="CSV review"
                  className="space-y-3"
                >
                  <p className="text-sm text-muted-foreground">Projected availability can change if stock is held for waiting customers.</p>
                  {preview.groups.map(group => (
                    <div
                      key={JSON.stringify([
                        group.manufacturer,
                        group.model,
                      ])}
                      className="rounded-lg border p-3 text-sm"
                    >
                      <p className="font-medium">
                        {group.manufacturer}
                        {" "}
                        {group.model}
                        {" "}
                        ·
                        {" "}
                        {group.mode === "restock" ? "Restock" : "New model"}
                      </p>
                      <p>
                        {group.newUnits}
                        {" "}
                        new ·
                        {" "}
                        {group.skipped}
                        {" "}
                        skipped ·
                        {" "}
                        {group.currentAvailable}
                        {" "}
                        currently available ·
                        {" "}
                        {group.projectedAvailable}
                        {" "}
                        projected
                      </p>
                    </div>
                  ))}
                  {preview.issueCount > 0
                    ? (
                        <div
                          role="alert"
                          className="rounded-lg border p-3 text-sm text-destructive"
                        >
                          <p className="font-medium">
                            Correct
                            {preview.issueCount}
                            {" "}
                            issue(s) before uploading.
                          </p>
                          <ul className="mt-2 list-inside list-disc space-y-1">
                            {preview.issues.map(issue => (
                              <li key={`${issue.line}-${issue.reason}`}>
                                {`Line ${issue.line}: ${issue.reason}`}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )
                    : !preview.canUpload && <p role="status">All units are already registered. There is nothing to add.</p>}
                </section>
              )
            : (
                <div className="space-y-3">
                  <Button
                    variant="outline"
                    asChild
                  >
                    <a
                      href="/downloads/device-stock-import-sample.csv"
                      download
                    >
                      <Download className="mr-2 h-4 w-4" />
                      {" "}
                      Download sample CSV
                    </a>
                  </Button>
                  <input
                    ref={inputRef}
                    type="file"
                    accept=".csv,text/csv"
                    className="sr-only"
                    tabIndex={-1}
                    aria-label="Select manufacturer stock CSV"
                    onChange={(event) => {
                      choose(event.currentTarget.files?.[0] ?? null);
                      event.currentTarget.value = "";
                    }}
                  />
                  <button
                    type="button"
                    className="flex w-full flex-col items-center gap-2 rounded-xl border border-dashed p-6 text-sm hover:bg-muted/50"
                    disabled={busy}
                    onClick={() => inputRef.current?.click()}
                    onDragOver={event => event.preventDefault()}
                    onDrop={(event) => {
                      event.preventDefault();
                      if (!busy)
                        choose(event.dataTransfer.files?.[0] ?? null);
                    }}
                  >
                    <FileUp className="h-5 w-5" />
                    Drop a CSV here or click to browse
                  </button>
                  {file && (
                    <div className="flex items-center justify-between gap-2 rounded-lg border px-3 py-1 text-sm">
                      <span className="truncate">{file.name}</span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="Remove selected file"
                        disabled={busy}
                        onClick={() => choose(null)}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </div>
              )}
        {error && (
          <p
            role="alert"
            className="text-sm text-destructive"
          >
            {error}
          </p>
        )}
        <DialogFooter>
          {receipt
            ? <Button onClick={() => close(false)}>Done</Button>
            : preview
              ? (
                  <>
                    <Button
                      variant="outline"
                      disabled={busy}
                      onClick={() => setPreview(null)}
                    >
                      Back
                    </Button>
                    <Button
                      disabled={busy || !preview.canUpload}
                      onClick={() => void upload()}
                    >
                      {busy ? "Uploading…" : "Upload Devices"}
                    </Button>
                  </>
                )
              : (
                  <>
                    <Button
                      variant="outline"
                      disabled={busy}
                      onClick={() => close(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      disabled={!file || busy}
                      onClick={() => void review()}
                    >
                      {busy ? "Reviewing…" : "Review CSV"}
                    </Button>
                  </>
                )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
