import type {
  PlatformValue, PlatformValuesInput,
} from "@truckmoov/api/auth/device-partner";
import {
  platformValueAdvice, platformValueError, platformValueText, useSetModelPlatformValues,
} from "@truckmoov/api/auth/device-partner";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";

type Draft = Record<string, {
  text: string; reset: boolean;
}>;

function draftOf(values: PlatformValue[]): Draft {
  return Object.fromEntries(values.map(v => [
    v.key,
    {
      text: String(v.value), reset: false,
    },
  ]));
}

/** The values the platform fills into this model's placeholders, read-only until approved. */
export function PlatformValuesSection({
  modelId, values, editable,
}: {
  modelId: string; values: PlatformValue[]; editable: boolean;
}) {
  if (!editable) {
    return (
      <div
        className="space-y-2"
        data-testid="platform-values"
      >
        <dl className="grid gap-3 sm:grid-cols-2">
          {values.map(v => (
            <div key={v.key}>
              <dt className="text-xs text-muted-foreground">{v.label}</dt>
              <dd className="mt-1 text-sm font-medium">{platformValueText(v)}</dd>
            </div>
          ))}
        </dl>
        <p className="text-xs text-muted-foreground">These can be changed for this model once it is approved.</p>
      </div>
    );
  }
  return (
    <EditablePlatformValues
      modelId={modelId}
      values={values}
    />
  );
}

/** Out-of-range numbers are refused before saving. */
function EditablePlatformValues({
  modelId, values,
}: {
  modelId: string; values: PlatformValue[];
}) {
  const save = useSetModelPlatformValues();
  const [
    draft,
    setDraft,
  ] = useState<Draft>(() => draftOf(values));
  const [
    serverError,
    setServerError,
  ] = useState<string | null>(null);

  const errors = Object.fromEntries(values.map(v => [
    v.key,
    platformValueError(
      v,
      draft[v.key]?.text ?? "",
    ),
  ]));
  const changes: PlatformValuesInput = {};
  for (const v of values) {
    const d = draft[v.key];
    if (!d)
      continue;
    if (d.reset && v.overridden)
      changes[v.key] = null;
    else if (!d.reset && d.text.trim() !== String(v.value))
      changes[v.key] = v.unit ? Number(d.text) : d.text.trim();
  }
  const dirty = Object.keys(changes).length > 0;
  const invalid = Object.values(errors).some(Boolean);

  const set = (key: string, text: string, reset = false) => {
    setServerError(null);
    setDraft(d => ({
      ...d, [key]: {
        text, reset,
      },
    }));
  };

  return (
    <div
      className="space-y-3"
      data-testid="platform-values"
    >
      <p className="text-sm text-muted-foreground">Filled into this model's commands by the platform. Installers never type them.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        {values.map(v => (
          <div
            key={v.key}
            className="space-y-1.5"
          >
            <Label htmlFor={`pv-${v.key}`}>{v.unit ? `${v.label} (${v.unit})` : v.label}</Label>
            <div className="flex gap-2">
              <Input
                id={`pv-${v.key}`}
                inputMode={v.unit ? "numeric" : undefined}
                type={v.unit ? "number" : "text"}
                min={v.min ?? undefined}
                max={v.max ?? undefined}
                value={draft[v.key]?.text ?? ""}
                aria-invalid={!!errors[v.key]}
                onChange={e => set(
                  v.key,
                  e.target.value,
                )}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="shrink-0"
                disabled={draft[v.key]?.text === String(v.recommended)}
                onClick={() => set(
                  v.key,
                  String(v.recommended),
                  true,
                )}
              >
                Use recommended
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              {platformValueAdvice(v)}
              {v.overridden ? " · set for this model" : ""}
            </p>
            {errors[v.key] && <p className="text-xs text-destructive">{errors[v.key]}</p>}
          </div>
        ))}
      </div>
      {serverError && <p className="text-sm text-destructive">{serverError}</p>}
      <div className="flex justify-end">
        <Button
          size="sm"
          disabled={!dirty || invalid}
          loading={save.isPending}
          onClick={() => save.mutate(
            {
              id: modelId, values: changes,
            },
            {
              onSuccess: () => toast.success("Platform values saved"),
              onError: (error) => {
                setServerError(error.message);
                toast.error(error.message);
              },
            },
          )}
        >
          Save platform values
        </Button>
      </div>
    </div>
  );
}
