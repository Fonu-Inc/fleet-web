import {
  nowIso, toDateParam,
} from "@truckmoov/app-core/utils/time-utils";

/*
 * CSV export for this portal. Also serves `@/lib/exportTable` (aliased in vite and tsconfig),
 * which the shared `ExportButton` imports; main and admin keep their own copies at that path.
 */

export type ExportColumn<T> = {
  header: string;
  accessor: keyof T | ((row: T) => unknown);
};

/** Quote a cell when it holds a comma, quote or newline. */
export function csvCell(value: unknown): string {
  if (value === null || value === undefined)
    return "";
  const str = String(value);
  return /[",\n\r]/.test(str) ? `"${str.replace(
    /"/g,
    "\"\"",
  )}"` : str;
}

/** Byte-order mark so Excel reads the file as UTF-8. */
const BOM = String.fromCharCode(0xFEFF);

/** Download `content` as a file named exactly `filename`. */
export function downloadFile(filename: string, content: string, type = "text/plain") {
  const url = URL.createObjectURL(new Blob(
    [content],
    { type },
  ));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/** Download `content` as a CSV file named exactly `filename`. */
export function downloadCsv(filename: string, content: string) {
  downloadFile(
    filename,
    BOM + content,
    "text/csv;charset=utf-8;",
  );
}

/** Export rows as `<filename>_<yyyy-MM-dd>.csv`. */
export function exportToCSV<T>(rows: T[], columns: ExportColumn<T>[], filename: string) {
  const lines = [
    columns.map(c => csvCell(c.header)).join(","),
    ...rows.map(row => columns
      .map(c => csvCell(typeof c.accessor === "function" ? c.accessor(row) : row[c.accessor]))
      .join(",")),
  ];
  downloadCsv(
    `${filename.replace(
      /[^\w-]+/g,
      "_",
    )}_${toDateParam(nowIso())}.csv`,
    lines.join("\n"),
  );
}
