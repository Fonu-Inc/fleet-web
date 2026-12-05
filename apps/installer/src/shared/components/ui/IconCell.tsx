import type { LucideIcon } from "lucide-react";
import type { ComponentProps } from "react";
import { TableCell } from "@/components/shadcn/table";
import { cn } from "@/lib/utils";

/**
 * A table's first cell with the design app's row icon tile on its left. The design adds these
 * to every table with a DOM observer; here the table picks its icon explicitly.
 */
export function IconCell({
  icon: Icon, className, children, ...props
}: ComponentProps<typeof TableCell> & { icon: LucideIcon }) {
  return (
    <TableCell
      className={cn(
        "relative h-16 !pl-[4.25rem]",
        className,
      )}
      {...props}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
      >
        <Icon className="h-5 w-5" />
      </span>
      {children}
    </TableCell>
  );
}
