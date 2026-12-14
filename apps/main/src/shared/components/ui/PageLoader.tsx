import { Loader2 } from "lucide-react";

/** Holds a page's place while what decides it (flags, setup status) loads, so nothing wrong flashes first. */
export function PageLoader() {
  return (
    <div
      role="status"
      aria-label="Loading"
      className="flex justify-center py-16"
    >
      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
    </div>
  );
}
