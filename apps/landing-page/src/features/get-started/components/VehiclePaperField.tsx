"use client";

import type {
  PaperStatus,
  VehiclePaper,
} from "@truckmoov/app-core/apply/vehiclePapers";
import {
  FileText,
  X,
} from "@phosphor-icons/react/dist/ssr";
import { PAPER_STATUS_LABEL } from "@truckmoov/app-core/apply/vehiclePapers";
import { useRef } from "react";
import {
  ICON_BUTTON_CLASS,
  SECONDARY_BUTTON_CLASS,
} from "@/features/get-started/utils/getStartedContent";
import { cn } from "@/shared/utils";

const STATUS_CLASS: Record<PaperStatus, string> = {
  verified: "bg-success/10 text-success",
  review: "bg-warning/10 text-warning",
  failed: "bg-destructive/10 text-destructive",
  checking: "bg-surface text-muted-foreground",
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
          "flex items-center gap-3 rounded-[12px] border-[0.5px] border-border px-3 py-2.5",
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
        <span className="hidden size-8 shrink-0 items-center justify-center rounded-[10px] bg-brand-tint sm:flex">
          <FileText className="size-4 text-brand-deep" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm font-medium text-heading">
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
        <button
          type="button"
          disabled={disabled}
          className={cn(
            SECONDARY_BUTTON_CLASS,
            "h-8 shrink-0 px-3",
          )}
          onClick={() => inputRef.current?.click()}
        >
          {file || status ? "Replace" : "Upload"}
        </button>
        {file && (
          <button
            type="button"
            disabled={disabled}
            aria-label={`Remove ${paper.label}`}
            className={cn(
              ICON_BUTTON_CLASS,
              "shrink-0",
            )}
            onClick={onRemove}
          >
            <X className="size-4" />
          </button>
        )}
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
