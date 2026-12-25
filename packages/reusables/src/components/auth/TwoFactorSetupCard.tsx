import type { TwoFactorDialogMode } from "./TwoFactorDialog";
import { useTwoFactor } from "@truckmoov/api/auth";
import { AlertTriangle, ShieldCheck } from "lucide-react";
import { useCallback, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/shadcn/alert";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/shadcn/card";
import { Skeleton } from "@/components/shadcn/skeleton";
import { TwoFactorDialog } from "./TwoFactorDialog";

/** TRU-FE-23 — two-factor as a page of its own; `TwoFactorDialog` does the setup and removal. */
export function TwoFactorSetupCard({ enrolRequired = false }: {
  /** The platform requires two-factor and this account has none yet. */
  enrolRequired?: boolean;
}) {
  const status = useTwoFactor();
  const [mode, setMode] = useState<TwoFactorDialogMode | null>(null);
  const close = useCallback(() => setMode(null), []);
  const state = status.data?.data;

  let body;
  if (status.isLoading) {
    body = <Skeleton className="h-10 w-48" />;
  }
  else if (status.isError || !state) {
    body = <p className="text-sm text-destructive">{status.error?.message ?? "Could not load two-factor status."}</p>;
  }
  else if (state.enrolled) {
    body = (
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">{`${state.recoveryCodesRemaining} recovery codes left.`}</p>
        {state.requiredByPlatform
          ? <p className="text-xs text-muted-foreground">The platform requires two-factor, so it can&apos;t be turned off.</p>
          : <Button variant="outline" onClick={() => setMode("disable")}>Turn off two-factor</Button>}
      </div>
    );
  }
  else {
    body = (
      <div className="space-y-3">
        {enrolRequired || state.requiredByPlatform
          ? (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertTitle>Two-factor is required</AlertTitle>
                <AlertDescription>Set it up now to keep using the platform.</AlertDescription>
              </Alert>
            )
          : null}
        <Button onClick={() => setMode("enable")} className="gap-2">
          <ShieldCheck className="h-4 w-4" />
          Set up two-factor
        </Button>
      </div>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Two-factor authentication
          {state?.enrolled
            ? <Badge variant="outline" className="rounded-full border-transparent bg-success/10 text-success">On</Badge>
            : null}
        </CardTitle>
        <CardDescription>A code from an authenticator app is asked for at every sign-in.</CardDescription>
      </CardHeader>
      <CardContent>{body}</CardContent>
      <TwoFactorDialog mode={mode} onClose={close} />
    </Card>
  );
}
