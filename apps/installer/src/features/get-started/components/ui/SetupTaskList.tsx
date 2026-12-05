import type { LucideIcon } from "lucide-react";
import {
  ArrowRight, Bell, CheckCircle2, ClipboardList, Clock, ShieldCheck,
} from "lucide-react";
import { Link } from "react-router";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/components/shadcn/card";
import { cn } from "@/lib/utils";

export type SetupTask = {
  key: "kyc" | "work" | "offers" | "notifications";
  label: string;
  description: string;
  href: string;
  action: string;
  done: boolean;
};

const ICONS: Record<SetupTask["key"], LucideIcon> = {
  kyc: ShieldCheck,
  work: Clock,
  offers: ClipboardList,
  notifications: Bell,
};

const PILL = "shrink-0 rounded-full border-transparent font-semibold whitespace-nowrap";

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
            : "Verification is the only required step. You can open the other steps in any order."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="space-y-3">
          {tasks.map((task) => {
            const Icon = task.done ? CheckCircle2 : ICONS[task.key];
            return (
              <li
                key={task.key}
                data-testid={`installer-step-${task.key}`}
                className="flex flex-wrap items-center gap-4 rounded-2xl border p-4"
              >
                <div className={cn(
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-full",
                  task.done ? "bg-success/15 text-success" : "bg-primary/15 text-primary",
                )}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                    {task.label}
                    {task.key === "kyc" && (
                      <Badge
                        variant="outline"
                        className="rounded-full border-destructive/30 bg-destructive/10 text-destructive"
                      >
                        Required
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground">{task.description}</p>
                </div>
                <Badge className={cn(
                  PILL,
                  task.done ? "bg-success/15 text-success hover:bg-success/15" : "bg-muted text-muted-foreground hover:bg-muted",
                )}
                >
                  {task.done ? "Completed" : "Not Started"}
                </Badge>
                {task.done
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
                          {task.action}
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
