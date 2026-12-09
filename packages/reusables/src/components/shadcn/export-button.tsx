import {Download} from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/shadcn/button";
import { exportToCSV, type ExportColumn } from "@/lib/exportTable";
import { toast } from "sonner";

interface ExportButtonProps<T> {
  rows: T[];
  /** Fetches every matching row at click time, for tables that only hold one page. Wins over `rows`. */
  loadRows?: () => Promise<T[]>;
  columns: ExportColumn<T>[];
  filename: string;
  label?: string;
  size?: "sm" | "default";
  disabled?: boolean;
}

/**
 * Standard table export button. Place at the top-right of any table container.
 * Exports current rows to CSV (Excel-compatible).
 */
export function ExportButton<T>({
  rows,
  loadRows,
  columns,
  filename,
  label = "Export Data",
  size = "sm",
  disabled }: ExportButtonProps<T>) {
  const [loading, setLoading] = useState(false);

  const handleExport = async () => {
    let exportRows = rows;
    if (loadRows) {
      setLoading(true);
      try {
        exportRows = await loadRows();
      } catch {
        toast.error("Export failed: the rows could not be loaded");
        return;
      } finally {
        setLoading(false);
      }
    }
    if (!exportRows || exportRows.length === 0) {
      toast.info("Nothing to export");
      return;
    }
    try {
      exportToCSV(exportRows, columns, filename);
      toast.success(`Exported ${exportRows.length} row${exportRows.length === 1 ? "" : "s"}`);
    } catch (e) {
      toast.error("Export failed");
    }
  };

  return (
    <Button
      variant="outline"
      size={size}
      onClick={() => void handleExport()}
      disabled={disabled}
      loading={loading}
      className="bg-transparent border-input"
    >
      <Download className="h-4 w-4 mr-2" />
      {label}
    </Button>
  );
}
