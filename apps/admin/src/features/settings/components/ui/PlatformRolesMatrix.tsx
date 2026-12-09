import type {
  PermissionDef, PermissionDomain,
} from "@/features/settings/utils/platformPermissions";
import {
  Check, Eye, Search, Shield, ShieldAlert, X,
} from "lucide-react";
import {
  Fragment, useMemo, useState,
} from "react";
import { Badge } from "@/components/shadcn/badge";
import { Input } from "@/components/shadcn/input";
import {
  Tooltip, TooltipContent, TooltipProvider, TooltipTrigger,
} from "@/components/shadcn/tooltip";
import { useStaffAccess } from "@/features/settings/hooks/useStaffAccess";
import { cn } from "@/lib/utils";

type Level = "full" | "view" | "none";

type MatrixRow = {
  domain: string;
  permission: PermissionDef;
  isRead: boolean;
};

function buildRows(domains: PermissionDomain[]): MatrixRow[] {
  const rows: MatrixRow[] = [];
  for (const domain of domains) {
    for (const perm of domain.permissions) {
      const action = perm.key.split(".").pop() ?? "";
      rows.push({
        domain: domain.label, permission: perm, isRead: action === "read",
      });
    }
  }
  return rows;
}

function levelFor(row: MatrixRow, permissions: string[]): Level {
  if (!permissions.includes(row.permission.key))
    return "none";
  return row.isRead ? "view" : "full";
}

const LEVEL_META: Record<Level, {
  icon: typeof Check; label: string; className: string;
}> = {
  full: {
    icon: Check, label: "Granted, role can perform this action", className: "bg-success/10 text-success",
  },
  view: {
    icon: Eye, label: "View only, read access, no changes", className: "bg-warning/10 text-warning",
  },
  none: {
    icon: X, label: "Not granted", className: "bg-muted text-muted-foreground",
  },
};

function LevelCell({ level }: { level: Level }) {
  const meta = LEVEL_META[level];
  const Icon = meta.icon;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          className={cn(
            "mx-auto flex h-7 w-7 items-center justify-center rounded-lg",
            meta.className,
          )}
          aria-label={meta.label}
        >
          <Icon className="h-4 w-4" />
        </span>
      </TooltipTrigger>
      <TooltipContent>{meta.label}</TooltipContent>
    </Tooltip>
  );
}

/** "What each role can do" — fleetflow's `PlatformRolesMatrix`, over the server's staff roles and catalog. */
export function PlatformRolesMatrix() {
  const {
    roles, domains,
  } = useStaffAccess();
  const [
    search,
    setSearch,
  ] = useState("");

  const rows = useMemo(
    () => buildRows(domains),
    [domains],
  );
  const filtered = useMemo(
    () => {
      const q = search.trim().toLowerCase();
      if (!q)
        return rows;
      return rows.filter(
        r =>
          r.permission.label.toLowerCase().includes(q)
          || r.domain.toLowerCase().includes(q),
      );
    },
    [
      rows,
      search,
    ],
  );

  const grouped = useMemo(
    () => {
      const map = new Map<string, MatrixRow[]>();
      for (const row of filtered) {
        const list = map.get(row.domain) ?? [];
        list.push(row);
        map.set(
          row.domain,
          list,
        );
      }
      return Array.from(map.entries());
    },
    [filtered],
  );

  return (
    <div className="rounded-2xl surface-sleek text-card-foreground surface-sleek">
      <div className="flex flex-col space-y-1.5 p-6 pb-4 gap-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold leading-none tracking-tight text-foreground font-display flex items-center gap-2">
              <Shield className="h-4 w-4 text-primary" />
              What each role can do
            </h3>
            <p className="text-sm text-muted-foreground">
              Every platform permission and whether each role has it. Hover a cell for details.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            {([
              "full",
              "view",
              "none",
            ] as Level[]).map((lvl) => {
              const meta = LEVEL_META[lvl];
              const Icon = meta.icon;
              return (
                <span
                  key={lvl}
                  className="flex items-center gap-1.5 text-muted-foreground"
                >
                  <span className={cn(
                    "flex h-5 w-5 items-center justify-center rounded-md",
                    meta.className,
                  )}
                  >
                    <Icon className="h-3 w-3" />
                  </span>
                  {lvl === "full" ? "Can do" : lvl === "view" ? "View only" : "No access"}
                </span>
              );
            })}
          </div>
        </div>
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search a permission..."
            className="pl-9"
          />
        </div>
      </div>
      <div className="p-6 pt-0">
        <TooltipProvider delayDuration={150}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-separate border-spacing-0 text-sm">
              <thead>
                <tr>
                  <th className="sticky left-0 z-10 bg-card px-3 py-2 text-left font-medium text-muted-foreground">
                    Permission
                  </th>
                  {roles.map(role => (
                    <th
                      key={role.key}
                      className="px-3 py-2 text-center align-bottom"
                    >
                      <div className="flex flex-col items-center gap-1">
                        <span className="text-xs font-medium">{role.label}</span>
                        {!role.builtIn && (
                          <Badge
                            variant="outline"
                            className="rounded-full text-[10px]"
                          >
                            Custom
                          </Badge>
                        )}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {grouped.map(([
                  domain,
                  domainRows,
                ]) => (
                  <Fragment key={domain}>
                    <tr>
                      <td
                        colSpan={roles.length + 1}
                        className="sticky left-0 bg-muted/40 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                      >
                        {domain}
                      </td>
                    </tr>
                    {domainRows.map(row => (
                      <tr
                        key={row.permission.key}
                        className="border-t border-border/60"
                      >
                        <td className="sticky left-0 z-10 bg-card px-3 py-2">
                          <div className="flex items-center gap-3">
                            <span
                              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
                              aria-hidden="true"
                            >
                              <ShieldAlert className="h-5 w-5" />
                            </span>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <span className="font-medium">{row.permission.label}</span>
                              </TooltipTrigger>
                              <TooltipContent
                                side="right"
                                className="max-w-xs"
                              >
                                {row.permission.description}
                              </TooltipContent>
                            </Tooltip>
                          </div>
                        </td>
                        {roles.map(role => (
                          <td
                            key={role.key}
                            className="px-3 py-2"
                          >
                            <LevelCell level={levelFor(
                              row,
                              role.permissions,
                            )}
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </Fragment>
                ))}
                {grouped.length === 0 && (
                  <tr>
                    <td
                      colSpan={roles.length + 1}
                      className="px-3 py-6 text-center text-muted-foreground"
                    >
                      No permissions match your search.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </TooltipProvider>
      </div>
    </div>
  );
}
