import type {
  FeatureFlagHistoryEntry, FeatureFlagState, SystemFeatureFlag,
} from "@truckmoov/api/auth";
import { useQuery } from "@tanstack/react-query";
import {
  getSystemFeatureFlagsHistoryQueryOptions,
  getSystemFeatureFlagsQueryOptions,
  useUpdateFeatureFlag,
} from "@truckmoov/api/auth";
import { useBillingPlans } from "@truckmoov/api/billing";
import { formatWithPattern } from "@truckmoov/app-core/utils/time-utils";
import {
  ChevronDown, Flag, History,
} from "lucide-react";
import {
  useMemo, useState,
} from "react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/shadcn/alert-dialog";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { Checkbox } from "@/components/shadcn/checkbox";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/shadcn/popover";
import { Skeleton } from "@/components/shadcn/skeleton";
import { Switch } from "@/components/shadcn/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/shadcn/table";
import { capabilitiesOptions } from "@/features/communications/messagingQueries";
import { hasPermission } from "@/features/communications/useMessagingAccess";
import { cn } from "@/lib/utils";

const SETTINGS_MANAGE = "admin.settings.manage";
const ROOTS = [
  "owner_operator",
  "enterprise",
] as const;
// KYC runs before a tenant or plan exists, so these are plain on/off switches.
const SWITCH_ONLY = new Set([
  "kyc_owner_operator",
  "kyc_enterprise",
  "kyc_device_partners",
]);
const ROOT_LABEL: Record<string, string> = {
  owner_operator: "Owner operator",
  enterprise: "Enterprise",
};

type Plan = {
  code: string; name: string;
};
type Patch = {
  isEnabled?: boolean; rolloutPercentage?: number; planCodes?: string[] | null;
};

function PlanPicker({
  plans, value, disabled, onChange,
}: {
  plans: Plan[];
  value: string[] | null;
  disabled: boolean;
  onChange: (next: string[] | null) => void;
}) {
  const selected = value ?? [];
  const label = selected.length === 0
    ? "All plans"
    : selected.length === 1
      ? (plans.find(p => p.code === selected[0])?.name ?? selected[0])
      : `${selected.length} plans`;
  const toggle = (code: string, checked: boolean) => {
    const next = checked ? [
      ...selected,
      code,
    ] : selected.filter(c => c !== code);
    onChange(next.length ? next : null);
  };
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="w-36 justify-between"
          disabled={disabled}
        >
          <span className="truncate">{label}</span>
          <ChevronDown className="h-4 w-4 opacity-60" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-60 space-y-2 p-3"
      >
        <p className="text-xs text-muted-foreground">None selected means every plan.</p>
        {plans.map(plan => (
          <label
            key={plan.code}
            className="flex cursor-pointer items-center gap-2 text-sm"
          >
            <Checkbox
              checked={selected.includes(plan.code)}
              onCheckedChange={c => toggle(
                plan.code,
                c === true,
              )}
            />
            {plan.name}
          </label>
        ))}
        {selected.filter(c => !plans.some(p => p.code === c)).map(code => (
          <label
            key={code}
            className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground"
          >
            <Checkbox
              checked
              onCheckedChange={() => toggle(
                code,
                false,
              )}
            />
            {code}
          </label>
        ))}
      </PopoverContent>
    </Popover>
  );
}

function RolloutInput({
  value, disabled, onCommit,
}: {
  value: number;
  disabled: boolean;
  onCommit: (next: number) => void;
}) {
  const [
    draft,
    setDraft,
  ] = useState(String(value));
  const commit = () => {
    const next = Number(draft);
    if (draft.trim() === "" || !Number.isInteger(next) || next < 0 || next > 100) {
      toast.error("Rollout must be a whole number from 0 to 100.");
      setDraft(String(value));
      return;
    }
    if (next !== value)
      onCommit(next);
  };
  return (
    <div className="flex items-center gap-1">
      <Input
        type="number"
        min={0}
        max={100}
        step={1}
        className="h-8 w-20"
        aria-label="Rollout percentage"
        value={draft}
        disabled={disabled}
        onChange={e => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter")
            commit();
        }}
      />
      <span className="text-sm text-muted-foreground">%</span>
    </div>
  );
}

/**
 * `offParent` names the switched-off flag above this one: the row shows off and locked, and
 * its own saved value comes back when that parent is switched on again.
 */
function FlagRow({
  flag, depth, plans, readOnly, offParent, onPatch,
}: {
  flag: SystemFeatureFlag;
  depth: number;
  plans: Plan[];
  readOnly: boolean;
  offParent?: string;
  onPatch: (flag: SystemFeatureFlag, patch: Patch) => void;
}) {
  const locked = readOnly || !!offParent;
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 border-b border-border/50 py-3 last:border-b-0",
        offParent && "opacity-60",
      )}
      style={{ paddingLeft: depth * 24 }}
    >
      <div className="min-w-0 flex-1">
        <Label htmlFor={`flag-${flag.featureKey}-${depth}`}>{flag.featureName}</Label>
        <p className="text-sm text-muted-foreground">{flag.featureDescription}</p>
        {offParent && <p className="text-xs text-muted-foreground">{`Off while ${offParent} is off.`}</p>}
      </div>
      <div className="flex items-center gap-3">
        {!SWITCH_ONLY.has(flag.featureKey) && (
          <>
            <PlanPicker
              plans={plans}
              value={flag.planCodes}
              disabled={locked}
              onChange={planCodes => onPatch(
                flag,
                { planCodes },
              )}
            />
            <RolloutInput
              key={flag.rolloutPercentage}
              value={flag.rolloutPercentage}
              disabled={locked}
              onCommit={rolloutPercentage => onPatch(
                flag,
                { rolloutPercentage },
              )}
            />
          </>
        )}
        <Switch
          id={`flag-${flag.featureKey}-${depth}`}
          checked={flag.isEnabled && !offParent}
          disabled={locked}
          onCheckedChange={isEnabled => onPatch(
            flag,
            { isEnabled },
          )}
        />
      </div>
    </div>
  );
}

function FlagTree({
  flag, depth, childrenOf, offParent, ...rest
}: {
  flag: SystemFeatureFlag;
  depth: number;
  childrenOf: (key: string) => SystemFeatureFlag[];
  offParent?: string;
  plans: Plan[];
  readOnly: boolean;
  onPatch: (flag: SystemFeatureFlag, patch: Patch) => void;
}) {
  return (
    <>
      <FlagRow
        flag={flag}
        depth={depth}
        offParent={offParent}
        {...rest}
      />
      {childrenOf(flag.featureKey).map(child => (
        <FlagTree
          key={child.featureKey}
          flag={child}
          depth={depth + 1}
          childrenOf={childrenOf}
          offParent={offParent ?? (flag.isEnabled ? undefined : flag.featureName)}
          {...rest}
        />
      ))}
    </>
  );
}

function describeState(state: FeatureFlagState | null) {
  if (!state)
    return "Not recorded";
  const plans = state.planCodes?.length ? state.planCodes.join(", ") : "all plans";
  return `${state.isEnabled ? "On" : "Off"}, ${state.rolloutPercentage}%, ${plans}`;
}

function HistoryPanel({ names }: { names: Map<string, string> }) {
  const historyQuery = useQuery(getSystemFeatureFlagsHistoryQueryOptions());
  const entries: FeatureFlagHistoryEntry[] = historyQuery.data?.data?.entries ?? [];
  return (
    <div className="rounded-2xl surface-sleek text-card-foreground">
      <div className="flex flex-col space-y-1.5 p-6 pb-4">
        <h3 className="text-base font-semibold leading-none tracking-tight text-foreground font-display flex items-center gap-2">
          <History className="h-5 w-5 text-primary" />
          History
        </h3>
        <p className="text-sm text-muted-foreground">Every change to a feature flag, newest first</p>
      </div>
      <div className="p-6 pt-0">
        {historyQuery.isLoading
          ? <Skeleton className="h-24 w-full" />
          : historyQuery.isError
            ? <p className="text-sm text-destructive">{historyQuery.error.message}</p>
            : entries.length === 0
              ? <p className="text-sm text-muted-foreground">No changes yet.</p>
              : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Feature</TableHead>
                        <TableHead>Changed by</TableHead>
                        <TableHead>When</TableHead>
                        <TableHead>Before → After</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {entries.map(entry => (
                        <TableRow key={`${entry.featureKey}-${entry.at}`}>
                          <TableCell className="font-medium">{names.get(entry.featureKey) ?? entry.featureKey}</TableCell>
                          <TableCell>{entry.actorEmail ?? entry.actorId ?? "System"}</TableCell>
                          <TableCell className="whitespace-nowrap text-muted-foreground">
                            {formatWithPattern(
                              entry.at,
                              "MMM dd, yyyy HH:mm",
                            )}
                          </TableCell>
                          <TableCell className="text-sm">
                            <span className="text-muted-foreground">{describeState(entry.before)}</span>
                            {" → "}
                            <span>{describeState(entry.after)}</span>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
      </div>
    </div>
  );
}

/** Feature flags under the two account-type roots; a child under both roots shows under both. */
export function FeatureFlagsSection() {
  const flagsQuery = useQuery(getSystemFeatureFlagsQueryOptions());
  const capabilitiesQuery = useQuery(capabilitiesOptions());
  const plansQuery = useBillingPlans({
    params: {
      status: "all", page: 1, limit: 100,
    },
  });
  const update = useUpdateFeatureFlag();
  const [
    confirmRoot,
    setConfirmRoot,
  ] = useState<SystemFeatureFlag | null>(null);

  const flags = useMemo(
    () => flagsQuery.data?.data?.flags ?? [],
    [flagsQuery.data],
  );
  const plans: Plan[] = (plansQuery.data?.data.items ?? []).map(p => ({
    code: p.code, name: p.name,
  }));
  const readOnly = !hasPermission(
    capabilitiesQuery.data?.permissions,
    SETTINGS_MANAGE,
  );
  const names = useMemo(
    () => new Map(flags.map(f => [
      f.featureKey,
      f.featureName,
    ])),
    [flags],
  );
  const childrenOf = useMemo(
    () => {
      const byParent = new Map<string, SystemFeatureFlag[]>();
      for (const flag of flags) {
        for (const parent of flag.parentKeys) {
          byParent.set(
            parent,
            [
              ...(byParent.get(parent) ?? []),
              flag,
            ],
          );
        }
      }
      return (key: string) => byParent.get(key) ?? [];
    },
    [flags],
  );

  const save = (flag: SystemFeatureFlag, patch: Patch) => update.mutate(
    {
      key: flag.featureKey, data: patch,
    },
    {
      onSuccess: () => toast.success(`${flag.featureName} updated`),
      onError: error => toast.error(error.message),
    },
  );
  const onPatch = (flag: SystemFeatureFlag, patch: Patch) => {
    if (patch.isEnabled === false && (ROOTS as readonly string[]).includes(flag.featureKey)) {
      setConfirmRoot(flag);
      return;
    }
    save(
      flag,
      patch,
    );
  };

  const roots = [
    ...ROOTS.map(key => flags.find(f => f.featureKey === key)).filter((f): f is SystemFeatureFlag => !!f),
    ...flags.filter(f => f.category === "platform"),
  ];

  return (
    <>
      <div className="rounded-2xl surface-sleek text-card-foreground">
        <div className="flex flex-col space-y-1.5 p-6 pb-4">
          <h3 className="text-base font-semibold leading-none tracking-tight text-foreground font-display flex items-center gap-2">
            <Flag className="h-5 w-5 text-primary" />
            Feature flags
            {readOnly && !capabilitiesQuery.isLoading && <Badge variant="secondary">Read only</Badge>}
          </h3>
          <p className="text-sm text-muted-foreground">
            Switch features per account type, limit them to plans, or roll them out to a share of tenants
          </p>
        </div>
        <div className="p-6 pt-0 space-y-6">
          {flagsQuery.isLoading
            ? <Skeleton className="h-40 w-full" />
            : flagsQuery.isError
              ? <p className="text-sm text-destructive">{flagsQuery.error.message}</p>
              : roots.map(root => (
                  <div
                    key={root.featureKey}
                    className="rounded-xl border border-border/60 px-4"
                  >
                    <FlagTree
                      flag={root}
                      depth={0}
                      childrenOf={childrenOf}
                      plans={plans}
                      readOnly={readOnly || update.isPending}
                      onPatch={onPatch}
                    />
                  </div>
                ))}
        </div>
      </div>

      <HistoryPanel names={names} />

      <AlertDialog
        open={!!confirmRoot}
        onOpenChange={() => setConfirmRoot(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Switch off
              {" "}
              {confirmRoot ? (ROOT_LABEL[confirmRoot.featureKey] ?? confirmRoot.featureName) : ""}
              ?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Every user of this account type will be signed out within seconds and can't sign in again
              until it's back on. The account type is also hidden from sign-up, apply and every portal.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => confirmRoot && save(
                confirmRoot,
                { isEnabled: false },
              )}
            >
              Switch off
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
