import type {
  Access, MatrixRole, PermissionArea,
} from "@/features/settings/utils/roleAccess";
import {
  Check, Eye, Search, Shield, X,
} from "lucide-react";
import {
  useMemo, useState,
} from "react";
import { Input } from "@/components/shadcn/input";
import { Skeleton } from "@/components/shadcn/skeleton";
import {
  Tooltip, TooltipContent, TooltipProvider, TooltipTrigger,
} from "@/components/shadcn/tooltip";
import {
  accessFor, AREA_WHERE,
} from "@/features/settings/utils/roleAccess";

const LEGEND: {
  access: Access; label: string; detail: string; chip: string; icon: typeof Check;
}[] = [
  {
    access: "full", label: "Can do", detail: "Can see and change this", chip: "bg-success/10 text-success", icon: Check,
  },
  {
    access: "read", label: "View only", detail: "Can see this, no changes", chip: "bg-warning/10 text-warning", icon: Eye,
  },
  {
    access: "none", label: "No access", detail: "Not granted", chip: "bg-muted text-muted-foreground", icon: X,
  },
];

const CARD_TITLE = "font-semibold tracking-tight text-foreground font-display flex items-center gap-2 text-base";

const LEGEND_BY_ACCESS = Object.fromEntries(LEGEND.map(l => [
  l.access,
  l,
])) as Record<Access, (typeof LEGEND)[number]>;

type Props = {
  roles: MatrixRole[];
  areas: PermissionArea[];
  loading: boolean;
  error: string | null;
};

/** Settings → Users: each role's real grants, one row per area of the permission catalogue. */
export function RolePermissionsMatrix({
  roles, areas, loading, error,
}: Props) {
  const [
    search,
    setSearch,
  ] = useState("");

  const rows = useMemo(
    () => {
      const q = search.trim().toLowerCase();
      return q ? areas.filter(a => a.label.toLowerCase().includes(q)) : areas;
    },
    [
      search,
      areas,
    ],
  );

  return (
    <div className="rounded-2xl surface-sleek text-card-foreground surface-sleek">
      <div className="flex flex-col space-y-1.5 p-6 pb-4 gap-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className={CARD_TITLE}>
              <Shield className="h-4 w-4 text-primary" />
              What each role can do
            </h3>
            <p className="text-sm text-muted-foreground">Every permission in your organisation and whether each role has it. Hover a cell for details.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            {LEGEND.map(l => (
              <span
                key={l.access}
                className="flex items-center gap-1.5 text-muted-foreground"
              >
                <span className={`flex h-5 w-5 items-center justify-center rounded-md ${l.chip}`}>
                  <l.icon className="h-3 w-3" />
                </span>
                {l.label}
              </span>
            ))}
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
        {loading
          ? <Skeleton className="h-64 w-full" />
          : error
            ? <p className="py-8 text-center text-sm text-destructive">{error}</p>
            : (
                <TooltipProvider delayDuration={150}>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[720px] border-separate border-spacing-0 text-sm">
                      <thead>
                        <tr>
                          <th className="sticky left-0 z-10 bg-card px-3 py-2 text-left font-medium text-muted-foreground">Permission</th>
                          {roles.map(role => (
                            <th
                              key={role.key}
                              className="px-3 py-2 text-center align-bottom"
                            >
                              <span className="text-xs font-medium">{role.label}</span>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map(area => (
                          <tr
                            key={area.resource}
                            className="border-t border-border/60"
                          >
                            <td className="sticky left-0 z-10 bg-card px-3 py-2 font-medium">
                              {area.label}
                              {AREA_WHERE[area.resource] && <p className="text-xs font-normal text-muted-foreground">{AREA_WHERE[area.resource]}</p>}
                            </td>
                            {roles.map((role) => {
                              const cell = LEGEND_BY_ACCESS[accessFor(
                                role.permissions,
                                area,
                              )];
                              return (
                                <td
                                  key={role.key}
                                  className="px-3 py-2"
                                >
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <span
                                        className={`mx-auto flex h-7 w-7 items-center justify-center rounded-lg ${cell.chip}`}
                                        aria-label={cell.detail}
                                      >
                                        <cell.icon className="h-4 w-4" />
                                      </span>
                                    </TooltipTrigger>
                                    <TooltipContent>{cell.detail}</TooltipContent>
                                  </Tooltip>
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                        {rows.length === 0 && (
                          <tr>
                            <td
                              colSpan={roles.length + 1}
                              className="py-6 text-center text-muted-foreground"
                            >
                              No permissions match that search.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </TooltipProvider>
              )}
      </div>
    </div>
  );
}
