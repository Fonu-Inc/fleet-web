import type { ReactNode } from "react";
import { Button } from "@/components/shadcn/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import { DetailSkeleton } from "@/components/ui/skeletons";
import { cn } from "@/lib/utils";

/** A labelled box from the design's record dialogs. */
export function RecordFact({
  label, children, small,
}: {
  label: string; children: ReactNode; small?: boolean;
}) {
  return (
    <div className="rounded-xl border border-border/60 p-3">
      <p className={cn(
        "uppercase tracking-wide text-muted-foreground",
        small ? "text-[11px]" : "text-xs",
      )}
      >
        {label}
      </p>
      <p className={cn(
        "mt-1 font-medium",
        !small && "text-sm",
      )}
      >
        {children}
      </p>
    </div>
  );
}

/** The quotation, invoice and payment dialogs share this shell: number and badge as the title, then the body once loaded. */
export function BillingRecordDialog({
  open, onClose, width, maxHeight = "max-h-[88vh]", title, badge, description, query, children,
}: {
  open: boolean;
  onClose: () => void;
  width: "max-w-2xl" | "max-w-3xl";
  maxHeight?: "max-h-[85vh]" | "max-h-[88vh]";
  title: string | undefined;
  badge: ReactNode;
  description: string | undefined;
  query: {
    isLoading: boolean; isError: boolean; error: { message?: string } | null; refetch: () => unknown;
  };
  children: ReactNode;
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={o => !o && onClose()}
    >
      <DialogContent className={cn(
        "overflow-y-auto rounded-2xl",
        maxHeight,
        width,
      )}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            {title ?? "-"}
            {badge}
          </DialogTitle>
          <DialogDescription>{description ?? "-"}</DialogDescription>
        </DialogHeader>
        {query.isLoading && <DetailSkeleton items={6} />}
        {query.isError && (
          <div className="py-8 text-center">
            <p className="text-sm font-medium">Couldn't load details</p>
            <p className="text-xs text-muted-foreground">{query.error?.message}</p>
            <Button
              variant="outline"
              size="sm"
              className="mt-3"
              onClick={() => void query.refetch()}
            >
              Try again
            </Button>
          </div>
        )}
        {children}
      </DialogContent>
    </Dialog>
  );
}
