import {
  Compass, LayoutDashboard,
} from "lucide-react";
import { useEffect } from "react";
import {
  useLocation, useNavigate,
} from "react-router";
import { Button } from "@/components/shadcn/button";
import { GoBackButton } from "./GoBackButton";

/**
 * Catch-all route for every app, and what a signed-in user sees on a page their
 * role cannot open. `/` resolves to each app's own home, so the dashboard button
 * needs no per-app config.
 */
export default function NotFound() {
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(
    () => {
      console.error(
        "404: no route for",
        location.pathname,
      );
    },
    [location.pathname],
  );

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <div className="flex w-full max-w-md animate-fade-in flex-col items-center text-center motion-reduce:animate-none">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 ring-1 ring-primary/20">
          <Compass
            aria-hidden="true"
            className="h-7 w-7 text-primary"
          />
        </div>

        <p
          aria-hidden="true"
          className="mt-6 font-mono text-7xl font-semibold tracking-tighter text-primary tabular-nums sm:text-8xl"
        >
          404
        </p>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-foreground">
          Page not found
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you were looking for doesn’t exist, has moved, or isn’t available to your account.
        </p>

        <div className="mt-8 flex w-full flex-col-reverse gap-3 sm:w-auto sm:flex-row">
          <GoBackButton />
          <Button
            onClick={() => navigate(
              "/",
              { replace: true },
            )}
          >
            <LayoutDashboard className="mr-2 h-4 w-4" />
            Go to dashboard
          </Button>
        </div>

        <p className="mt-10 max-w-full break-all text-xs text-muted-foreground/70">
          Requested:
          {" "}
          <span className="font-mono">{location.pathname}</span>
        </p>
      </div>
    </div>
  );
}
