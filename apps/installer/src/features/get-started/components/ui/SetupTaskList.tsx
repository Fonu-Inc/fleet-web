import type { LucideIcon } from "lucide-react";
import {
  ArrowRight, Bell, CircleCheck, ClipboardList, Clock, ShieldCheck,
} from "lucide-react";
import { Link } from "react-router";
import { Button } from "@/components/shadcn/button";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/shared/components/ui/Card";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { ToneBadge } from "@/shared/components/ui/ToneBadge";
import { SETUP_PENDING_HINT } from "@/shared/utils/setup";

export type SetupTask = {
  key: "kyc" | "work" | "offers" | "notifications";
  label: string;
  description: string;
  href: string;
  action: string;
  done: boolean;
  /** Verification came back rejected: it is open again, to be corrected and resubmitted. */
  rejected?: boolean;
};

const ICONS: Record<SetupTask["key"], LucideIcon> = {
  kyc: ShieldCheck,
  work: Clock,
  offers: ClipboardList,
  notifications: Bell,
};

/** The design app's Get Started list: verification first, the optional steps after it. */
export function SetupTaskList({ tasks }: { tasks: SetupTask[] }) {
  const kycDone = tasks.find(t => t.key === "kyc")?.done ?? true;

  return (
    <Card
      className="rounded-2xl"
      data-testid="installer-get-started"
    >
      <CardHeader>
        <CardTitle className="text-base">{kycDone ? "What Would You Like to Do Next?" : "Verify Your Account"}</CardTitle>
        <CardDescription>
          {kycDone
            ? "Your pages are now unlocked. Pick any of these to continue, in any order."
            : "Verification is the only required step. The other steps open once it is submitted."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="space-y-3">
          {tasks.map((task) => {
            const Icon = task.done ? CircleCheck : ICONS[task.key];
            return (
              <li
                key={task.key}
                data-testid={`installer-step-${task.key}`}
                className="flex flex-wrap items-center gap-4 rounded-2xl border p-4"
              >
                <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${task.done ? "bg-success/15 text-success" : "bg-primary/15 text-primary"}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                    {task.label}
                    {task.key === "kyc" && <ToneBadge tone="danger">Required</ToneBadge>}
                  </p>
                  <p className="text-sm text-muted-foreground">{task.description}</p>
                </div>
                <StatusBadge value={task.done ? "Completed" : task.rejected ? "Rejected" : "Not Started"} />
                {!kycDone && task.key !== "kyc"
                  ? (
                      <Button
                        size="sm"
                        className="gap-1.5"
                        disabled
                        title={SETUP_PENDING_HINT}
                      >
                        {task.action}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    )
                  : task.done
                    ? (
                        <Button
                          asChild
                          size="sm"
                          variant="outline"
                          className="bg-transparent"
                        >
                          <Link to={task.href}>View</Link>
                        </Button>
                      )
                    : (
                        <Button
                          asChild
                          size="sm"
                          className="gap-1.5"
                        >
                          <Link to={task.href}>
                            {task.rejected ? "Fix and Resubmit" : task.action}
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        </Button>
                      )}
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
