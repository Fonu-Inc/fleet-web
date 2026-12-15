import type {
  PaperStatus,
  VehiclePaper,
} from "@truckmoov/app-core/apply/vehiclePapers";
import { PAPER_STATUS_LABEL } from "@truckmoov/app-core/apply/vehiclePapers";
import {
  FileText,
  X,
} from "lucide-react";
import { useRef } from "react";
import { Button } from "@/components/shadcn/button";
import { cn } from "@/lib/utils";

const STATUS_CLASS: Record<PaperStatus, string> = {
  verified: "bg-success/10 text-success",
  review: "bg-warning/10 text-warning",
  failed: "bg-destructive/10 text-destructive",
  checking: "bg-muted text-muted-foreground",
};

const ACCEPT = "application/pdf,.pdf,image/jpeg,image/png,.jpg,.jpeg,.png";

/** One vehicle paper as a single compact row: what it is, the chosen file or the one on file, and its check. */
export function VehiclePaperField({
  paper,
  file,
  status,
  required,
  error,
  disabled,
  onPick,
  onRemove,
}: {
  paper: VehiclePaper;
  file: File | null | undefined;
  /** The check on the paper already filed, shown until a new file is chosen. */
  status?: PaperStatus | null;
  required?: boolean;
  error?: string | null;
  disabled?: boolean;
  onPick: (file: File) => void;
  onRemove: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const detail = file ? `${file.name} · ${(file.size / 1024 / 1024).toFixed(2)} MB` : paper.hint;

  return (
    <div className="space-y-1">
      <div
        className={cn(
          "flex items-center gap-3 rounded-lg border border-border px-3 py-2.5",
          error && "border-destructive",
        )}
        onDragOver={event => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          const dropped = event.dataTransfer.files?.[0];
          if (dropped && !disabled)
            onPick(dropped);
        }}
      >
        <span className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary/10 sm:flex">
          <FileText className="h-4 w-4 text-primary" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm font-medium">
            <span>
              {paper.label}
              {required && (
                <span
                  aria-hidden="true"
                  className="ml-0.5 text-destructive"
                >
                  *
                </span>
              )}
            </span>
            {!file && status && (
              <span className={cn(
                "rounded-full px-2 py-px text-[11px] font-medium",
                STATUS_CLASS[status],
              )}
              >
                {PAPER_STATUS_LABEL[status]}
              </span>
            )}
          </p>
          <p className={cn(
            "text-xs text-muted-foreground",
            file && "truncate",
          )}
          >
            {detail}
          </p>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT}
          className="hidden"
          aria-label={`Upload ${paper.label}`}
          onChange={(event) => {
            const chosen = event.target.files?.[0];
            if (chosen)
              onPick(chosen);
            event.target.value = "";
          }}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 shrink-0 px-3 text-xs"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
        >
          {file || status ? "Replace" : "Upload"}
        </Button>
        {file && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 w-8 shrink-0 p-0"
            aria-label={`Remove ${paper.label}`}
            disabled={disabled}
            onClick={onRemove}
          >
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
