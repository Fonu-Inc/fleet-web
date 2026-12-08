import type { ReactNode } from "react";

/** The design's job-detail field tile (`hm`): small uppercase label over the value. */
export function InfoTile({
  label, value,
}: {
  label: string;
  value: ReactNode;
}) {
  return (
    <div className="rounded-xl border p-3">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <div className="mt-0.5 break-words text-sm font-medium">{value || "-"}</div>
    </div>
  );
}

/** The design's unit-dialog tile (`Dp`): a smaller label. */
export function DetailTile({
  label, value,
}: {
  label: string;
  value: ReactNode;
}) {
  return (
    <div className="rounded-xl border p-3">
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-0.5 break-words text-sm font-medium">{value || "-"}</p>
    </div>
  );
}
