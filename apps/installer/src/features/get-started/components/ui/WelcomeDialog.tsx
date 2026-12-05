import { ArrowRight } from "lucide-react";
import { Button } from "@/components/shadcn/button";
import {
  Dialog, DialogContent, DialogDescription, DialogTitle,
} from "@/components/shadcn/dialog";

function TopRightDecor() {
  const points = [
    [
      20,
      40,
    ],
    [
      60,
      20,
    ],
    [
      100,
      50,
    ],
    [
      140,
      30,
    ],
    [
      80,
      70,
    ],
    [
      130,
      80,
    ],
  ];
  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute -right-2 -top-2 h-28 w-28 text-primary/60"
      viewBox="0 0 160 160"
      fill="none"
    >
      <g
        stroke="currentColor"
        strokeWidth="0.8"
      >
        <line
          x1="20"
          y1="40"
          x2="60"
          y2="20"
        />
        <line
          x1="60"
          y1="20"
          x2="100"
          y2="50"
        />
        <line
          x1="100"
          y1="50"
          x2="140"
          y2="30"
        />
        <line
          x1="60"
          y1="20"
          x2="80"
          y2="70"
        />
        <line
          x1="80"
          y1="70"
          x2="130"
          y2="80"
        />
        <line
          x1="100"
          y1="50"
          x2="130"
          y2="80"
        />
      </g>
      <g fill="currentColor">
        {points.map(([
          cx,
          cy,
        ]) => (
          <circle
            key={`${cx}-${cy}`}
            cx={cx}
            cy={cy}
            r={2.4}
          />
        ))}
      </g>
    </svg>
  );
}

function BottomLeftDecor() {
  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute -bottom-2 -left-2 h-20 w-20 text-primary/60"
      viewBox="0 0 100 100"
      fill="none"
    >
      <g
        stroke="currentColor"
        strokeWidth="0.8"
      >
        <line
          x1="10"
          y1="60"
          x2="40"
          y2="40"
        />
        <line
          x1="40"
          y1="40"
          x2="70"
          y2="70"
        />
        <line
          x1="40"
          y1="40"
          x2="30"
          y2="80"
        />
      </g>
      <g fill="currentColor">
        <circle
          cx="10"
          cy="60"
          r="2.2"
        />
        <circle
          cx="40"
          cy="40"
          r="2.2"
        />
        <circle
          cx="70"
          cy="70"
          r="2.2"
        />
        <circle
          cx="30"
          cy="80"
          r="2.2"
        />
      </g>
    </svg>
  );
}

/** Shown once on the installer's first visit to Get Started. */
export function WelcomeDialog({
  open, onDismiss,
}: {
  open: boolean;
  onDismiss: () => void;
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={o => !o && onDismiss()}
    >
      <DialogContent className="max-w-md overflow-hidden p-0">
        <div className="relative bg-background px-8 py-10">
          <TopRightDecor />
          <BottomLeftDecor />
          <div className="relative z-10 flex flex-col items-center gap-5 text-center">
            <DialogTitle className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Welcome to Fleet Pro 👋</DialogTitle>
            <DialogDescription className="mx-auto max-w-sm text-sm leading-relaxed text-muted-foreground">
              Your Installer account is ready. Complete your KYC and a few setup steps to start receiving installation offers and completing installations.
            </DialogDescription>
            <Button
              onClick={onDismiss}
              className="h-11 rounded-full px-10 text-base font-semibold shadow-md"
            >
              Continue
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
