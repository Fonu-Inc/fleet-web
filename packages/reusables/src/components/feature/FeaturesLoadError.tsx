import { AlertCircle, RotateCw } from "lucide-react";
import { Button } from "@/components/shadcn/button";

/** Shown in place of a page when the account's feature list couldn't be loaded. */
export function FeaturesLoadError({
  onRetry, retrying = false,
}: {
  onRetry: () => void;
  retrying?: boolean;
}) {
  return (
    <div
      role="alert"
      className="mx-auto mt-10 flex max-w-md flex-col items-center gap-3 rounded-xl border border-border/60 bg-card p-6 text-center"
    >
      <AlertCircle className="h-6 w-6 text-destructive" />
      <p className="font-medium text-foreground">We couldn't load your account's features</p>
      <p className="text-sm text-muted-foreground">Check your connection and try again.</p>
      <Button
        variant="outline"
        onClick={onRetry}
        disabled={retrying}
      >
        <RotateCw className="mr-2 h-4 w-4" />
        Retry
      </Button>
    </div>
  );
}
