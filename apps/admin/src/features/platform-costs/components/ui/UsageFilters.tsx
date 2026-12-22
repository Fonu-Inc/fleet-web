import type { PlatformUsageFilters } from "@truckmoov/api/auth/platform-usage";
import { useQuery } from "@tanstack/react-query";
import { getSystemTenantsQueryOptions } from "@truckmoov/api/auth";
import { PLATFORM_COST_KINDS } from "@truckmoov/api/auth/platform-usage";
import {
  RotateCcw, Search,
} from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/shadcn/button";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/shadcn/select";
import {
  defaultFilters,
  KIND_LABEL,
  KNOWN_OUTCOMES,
  KNOWN_PROVIDERS,
  KNOWN_REASONS,
} from "@/features/platform-costs/utils/platformCostsFormat";

const ALL = "all";

type TextKey = Exclude<keyof PlatformUsageFilters, "tenantId" | "kind" | "from" | "to">;

const TEXT_FIELDS: {
  key: TextKey; label: string; placeholder: string; suggestions?: string[];
}[] = [
  {
    key: "provider", label: "Provider", placeholder: "dotgo, meta, smtp…", suggestions: KNOWN_PROVIDERS,
  },
  {
    key: "actorId", label: "Who triggered it", placeholder: "User id or job name",
  },
  {
    key: "reasonCode", label: "Reason", placeholder: "otp, alert…", suggestions: KNOWN_REASONS,
  },
  {
    key: "outcome", label: "Outcome", placeholder: "accepted, delivered…", suggestions: KNOWN_OUTCOMES,
  },
  {
    key: "licencePeriodId", label: "Licence period", placeholder: "Licence period id",
  },
  {
    key: "linkedType", label: "Linked record type", placeholder: "e.g. device",
  },
  {
    key: "linkedId", label: "Linked record id", placeholder: "Record id",
  },
];

/** Edits a draft; the table only refetches on Apply. Parents key it on `value` so a new value resets the draft. */
export function UsageFilters({
  value, onApply,
}: {
  value: PlatformUsageFilters; onApply: (filters: PlatformUsageFilters) => void;
}) {
  const [
    draft,
    setDraft,
  ] = useState(value);
  const tenants = useQuery(getSystemTenantsQueryOptions()).data?.data?.tenants ?? [];
  const set = (key: keyof PlatformUsageFilters, v: string) => setDraft(d => ({
    ...d, [key]: v || undefined,
  }));
  const reset = () => {
    const next = defaultFilters();
    setDraft(next);
    onApply(next);
  };

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        onApply(draft);
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
        <div className="space-y-1.5">
          <Label htmlFor="pc-from">From</Label>
          <Input
            id="pc-from"
            type="date"
            value={draft.from ?? ""}
            max={draft.to}
            onChange={e => set(
              "from",
              e.target.value,
            )}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pc-to">To</Label>
          <Input
            id="pc-to"
            type="date"
            value={draft.to ?? ""}
            min={draft.from}
            onChange={e => set(
              "to",
              e.target.value,
            )}
          />
        </div>
        <div className="space-y-1.5">
          <Label>Tenant</Label>
          <Select
            value={draft.tenantId ?? ALL}
            onValueChange={v => set(
              "tenantId",
              v === ALL ? "" : v,
            )}
          >
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All tenants</SelectItem>
              {tenants.map(t => (
                <SelectItem
                  key={t.id}
                  value={t.id}
                >
                  {t.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Kind</Label>
          <Select
            value={draft.kind ?? ALL}
            onValueChange={v => set(
              "kind",
              v === ALL ? "" : v,
            )}
          >
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All kinds</SelectItem>
              {PLATFORM_COST_KINDS.map(k => (
                <SelectItem
                  key={k}
                  value={k}
                >
                  {KIND_LABEL[k]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {TEXT_FIELDS.map(f => (
          <div
            key={f.key}
            className="space-y-1.5"
          >
            <Label htmlFor={`pc-${f.key}`}>{f.label}</Label>
            <Input
              id={`pc-${f.key}`}
              value={draft[f.key] ?? ""}
              placeholder={f.placeholder}
              list={f.suggestions ? `pc-${f.key}-list` : undefined}
              onChange={e => set(
                f.key,
                e.target.value.trim(),
              )}
            />
            {f.suggestions && (
              <datalist id={`pc-${f.key}-list`}>
                {f.suggestions.map(s => (
                  <option
                    key={s}
                    value={s}
                  />
                ))}
              </datalist>
            )}
          </div>
        ))}
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={reset}
        >
          <RotateCcw className="mr-2 h-4 w-4" />
          Reset
        </Button>
        <Button type="submit">
          <Search className="mr-2 h-4 w-4" />
          Apply filters
        </Button>
      </div>
    </form>
  );
}
