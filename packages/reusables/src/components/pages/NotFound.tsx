import {
  LayoutDashboard, SatelliteDish,
} from "lucide-react";
import { useEffect } from "react";
import {
  useLocation, useNavigate,
} from "react-router";
import { Button } from "@/components/shadcn/button";
import { GoBackButton } from "./GoBackButton";

const ROUTE = "M40 250 C 90 240, 110 190, 160 185 S 240 150, 270 120";
const LOST_LEG = "M270 120 C 290 100, 310 92, 340 70";

function OffTheMap() {
  return (
    <svg
      viewBox="0 0 400 300"
      aria-hidden="true"
      className="h-auto w-full"
    >
      <defs>
        <pattern
          id="nf-grid"
          width="25"
          height="25"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M25 0H0V25"
            fill="none"
            className="stroke-border"
            strokeWidth="1"
          />
        </pattern>
        <radialGradient
          id="nf-fade"
          cx="50%"
          cy="50%"
          r="60%"
        >
          <stop
            offset="55%"
            stopColor="white"
          />
          <stop
            offset="100%"
            stopColor="black"
          />
        </radialGradient>
        <mask id="nf-mask">
          <rect
            width="400"
            height="300"
            fill="url(#nf-fade)"
          />
        </mask>
      </defs>

      <g mask="url(#nf-mask)">
        <rect
          width="400"
          height="300"
          fill="url(#nf-grid)"
          opacity="0.6"
        />
        <path
          d="M0 205 C 120 215, 200 160, 400 175"
          fill="none"
          className="stroke-muted-foreground/15"
          strokeWidth="14"
          strokeLinecap="round"
        />
        <path
          d="M120 0 C 130 110, 210 200, 230 300"
          fill="none"
          className="stroke-muted-foreground/15"
          strokeWidth="10"
          strokeLinecap="round"
        />
        <path
          d="M300 300 C 310 230, 350 200, 400 120"
          fill="none"
          className="stroke-muted-foreground/10"
          strokeWidth="8"
          strokeLinecap="round"
        />
      </g>

      <path
        d={ROUTE}
        fill="none"
        className="stroke-primary"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d={LOST_LEG}
        fill="none"
        className="stroke-primary/50"
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray="2 9"
      />

      <circle
        cx="40"
        cy="250"
        r="6"
        className="fill-background stroke-primary"
        strokeWidth="3"
      />

      <g transform="translate(270 120)">
        <circle
          r="10"
          className="fill-primary/20 animate-ping motion-reduce:animate-none"
          style={{ transformBox: "fill-box", transformOrigin: "center" }}
        />
        <circle
          r="7"
          className="fill-muted-foreground/60 stroke-background"
          strokeWidth="2.5"
        />
      </g>

      <g transform="translate(348 62)">
        <circle
          r="15"
          fill="none"
          className="stroke-muted-foreground/40"
          strokeWidth="1.5"
          strokeDasharray="3 4"
        />
        <text
          textAnchor="middle"
          dominantBaseline="central"
          className="fill-muted-foreground font-mono"
          fontSize="15"
          fontWeight="600"
        >
          ?
        </text>
      </g>
    </svg>
  );
}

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
      <div className="w-full max-w-lg animate-fade-in motion-reduce:animate-none">
        <div className="relative overflow-hidden rounded-2xl border border-border bg-card">
          <OffTheMap />

          <div className="absolute left-3 top-3 flex items-center gap-2 rounded-full border border-border bg-background/80 px-3 py-1 text-xs backdrop-blur-sm">
            <span className="h-2 w-2 rounded-full bg-destructive" />
            <span className="font-medium text-foreground">Signal lost</span>
          </div>

          <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-3 rounded-lg border border-border bg-background/80 px-3 py-2 backdrop-blur-sm">
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Last known location</p>
              <p className="truncate font-mono text-xs text-foreground">{location.pathname}</p>
            </div>
            <span className="shrink-0 font-mono text-xs font-semibold text-primary">404</span>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-center text-center">
          <div className="flex items-center gap-2 text-sm font-medium text-primary">
            <SatelliteDish
              aria-hidden="true"
              className="h-4 w-4"
            />
            Page not found
          </div>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            This page went off the map
          </h1>
          <p className="mt-2 max-w-sm text-sm text-muted-foreground">
            We can’t find a page at this address. It may have moved, or it isn’t available to your account.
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
              Back to dashboard
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
