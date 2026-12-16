import type { PartnerCommandPurpose } from "@truckmoov/api/auth/device-partner";
import type {
  DeviceModel, ModelCommand, ModelDraft, ModelSequenceStep,
} from "@/shared/utils/partnerDemoSeed";
import { useQuery } from "@tanstack/react-query";
import {
  COMMAND_PURPOSE_LABELS, isLocationCommand, LOCATION_COMMAND_ERROR, missingCommandPurposes, PARTNER_COMMAND_PURPOSES, partnerModelsQueryOptions, PLATFORM_COMMAND_PLACEHOLDERS,
} from "@truckmoov/api/auth/device-partner";
import {
  ArrowDown,
  ArrowUp,
  CircleAlert,
  CircleCheck,
  Clock,
  Eye,
  EyeOff,
  GripVertical,
  Hand,
  Plus,
  Send,
  Trash2,
} from "lucide-react";
import {
  useEffect, useState,
} from "react";
import { toast } from "sonner";
import {
  Alert, AlertDescription,
} from "@/components/shadcn/alert";
import { Button } from "@/components/shadcn/button";
import { Checkbox } from "@/components/shadcn/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/shadcn/select";
import { Textarea } from "@/components/shadcn/textarea";
import {
  BUILT_IN_VARIABLES,
  DEVICE_TYPES,
  draftFromModel,
  MODEL_FEATURES,
  MODEL_STEPS,
  parseVariable,
  placeholderNote,
  sequenceProblems,
  stepProblems,
  withSampleValues,
} from "@/features/partner-devices/utils/deviceModels";
import { cn } from "@/lib/utils";
import { ToneBadge } from "@/shared/components/ui/ToneBadge";

function newId(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(
    2,
    8,
  )}`;
}

type VariableDraft = {
  commandId: string;
  name: string;
  value: string;
  error?: string;
};

type TextKey = "brand" | "manufacturer" | "model";

/**
 * Add or edit a device model: Model Details → Command Library → Setup Sequence → Preview.
 * Editing an approved model saves a new version for approval.
 */
export function DeviceModelDialog({
  open, model, onOpenChange, onSave,
}: {
  open: boolean;
  /** The model to edit, or null to add one. */
  model: DeviceModel | null;
  onOpenChange: (open: boolean) => void;
  /** Resolves to the server's refusal, or null once saved. */
  onSave: (draft: ModelDraft, submit: boolean) => Promise<string | null>;
}) {
  const platformDefaults = useQuery(partnerModelsQueryOptions()).data?.platformDefaults;
  const [
    saveError,
    setSaveError,
  ] = useState<string | null>(null);
  const [
    draft,
    setDraft,
  ] = useState<ModelDraft>(() => draftFromModel(model));
  const [
    step,
    setStep,
  ] = useState(0);
  const [
    showPassword,
    setShowPassword,
  ] = useState(false);
  const [
    showProblems,
    setShowProblems,
  ] = useState(false);
  const [
    dragFrom,
    setDragFrom,
  ] = useState<number | null>(null);
  const [
    variableDraft,
    setVariableDraft,
  ] = useState<VariableDraft | null>(null);

  useEffect(
    () => {
      if (!open)
        return;
      setDraft(draftFromModel(model));
      setStep(0);
      setShowProblems(false);
      setVariableDraft(null);
      setSaveError(null);
    },
    [
      open,
      model,
    ],
  );

  const set = <K extends keyof ModelDraft>(key: K, value: ModelDraft[K]) => setDraft(d => ({
    ...d,
    [key]: value,
  }));
  const problems = sequenceProblems(
    draft.commands,
    draft.sequence,
  );
  const missingPurposes = missingCommandPurposes(draft.commands);
  const hasBasics = draft.brand.trim() && draft.manufacturer.trim() && draft.model.trim();
  const approved = model?.status === "Approved";
  const variables = draft.variables;
  const currentStepProblems = stepProblems(
    step,
    draft,
  );

  const addVariable = () => {
    if (!variableDraft)
      return;
    const result = parseVariable(
      variableDraft.name,
      variableDraft.value,
      variables,
    );
    if ("error" in result) {
      setVariableDraft({
        ...variableDraft,
        error: result.error,
      });
      return;
    }
    set(
      "variables",
      [
        ...variables,
        result.variable,
      ],
    );
    setVariableDraft(null);
    toast.success(`${result.variable.name} added to the variable list.`);
  };

  const updateCommand = (id: string, patch: Partial<ModelCommand>) => set(
    "commands",
    draft.commands.map(c => (c.id === id
      ? {
          ...c,
          ...patch,
        }
      : c)),
  );
  const updateStep = (index: number, next: ModelSequenceStep) => set(
    "sequence",
    draft.sequence.map((s, i) => (i === index ? next : s)),
  );
  const moveStep = (from: number, to: number) => {
    if (to < 0 || to >= draft.sequence.length)
      return;
    const next = [...draft.sequence];
    const [moved] = next.splice(
      from,
      1,
    );
    next.splice(
      to,
      0,
      moved,
    );
    set(
      "sequence",
      next,
    );
  };
  const addStep = (kind: ModelSequenceStep["kind"]) => {
    const id = newId("s");
    const stepToAdd: ModelSequenceStep = kind === "command"
      ? {
          id,
          kind,
          commandId: draft.commands[0]?.id ?? "",
        }
      : kind === "wait"
        ? {
            id,
            kind,
            seconds: 30,
          }
        : {
            id,
            kind,
            instruction: "",
          };
    set(
      "sequence",
      [
        ...draft.sequence,
        stepToAdd,
      ],
    );
  };
  const addPhotos = (files: FileList | null) => Array.from(files ?? []).forEach((file) => {
    const reader = new FileReader();
    reader.onload = () => setDraft(d => ({
      ...d,
      photos: [
        ...d.photos,
        String(reader.result),
      ].slice(
        0,
        4,
      ),
    }));
    reader.readAsDataURL(file);
  });

  const next = () => {
    if (currentStepProblems.length) {
      setShowProblems(true);
      return;
    }
    setShowProblems(false);
    setStep(s => Math.min(
      s + 1,
      MODEL_STEPS.length - 1,
    ));
  };
  const save = (submit: boolean) => {
    if (!hasBasics) {
      setStep(0);
      setShowProblems(true);
      toast.error("Brand, manufacturer and model name are required.");
      return;
    }
    if (draft.commands.some(c => isLocationCommand(c.text))) {
      setStep(1);
      toast.error(`${LOCATION_COMMAND_ERROR}.`);
      return;
    }
    if (submit && problems.length) {
      setStep(2);
      toast.error("Fix the setup sequence before submitting.");
      return;
    }
    setSaveError(null);
    void onSave(
      draft,
      submit,
    ).then(setSaveError);
  };

  const fixedStep = (n: number, label: string) => (
    <div className="flex items-center gap-2 rounded-xl border border-dashed bg-muted/40 p-3 text-sm">
      <ToneBadge tone={false}>{n}</ToneBadge>
      <span className="font-medium">{label}</span>
      <span className="ml-auto text-xs text-muted-foreground">Fixed</span>
    </div>
  );

  const sequenceStep = (s: ModelSequenceStep, index: number) => (
    <div
      key={s.id}
      draggable
      onDragStart={() => setDragFrom(index)}
      onDragOver={e => e.preventDefault()}
      onDrop={() => {
        if (dragFrom !== null) {
          moveStep(
            dragFrom,
            index,
          );
        }
        setDragFrom(null);
      }}
      className="flex items-start gap-2 rounded-xl border bg-card p-3"
    >
      <GripVertical
        className="mt-2 h-4 w-4 shrink-0 cursor-grab text-muted-foreground"
        aria-hidden
      />
      <ToneBadge
        variant="secondary"
        tone={false}
        className="mt-1.5 shrink-0"
      >
        {index + 2}
      </ToneBadge>
      <div className="min-w-0 flex-1 space-y-1.5">
        {s.kind === "command" && (
          <>
            <p className="text-xs font-medium text-muted-foreground">Send Command</p>
            <Select
              value={s.commandId}
              onValueChange={commandId => updateStep(
                index,
                {
                  ...s,
                  commandId,
                },
              )}
            >
              <SelectTrigger aria-label="Command"><SelectValue placeholder="Choose a command" /></SelectTrigger>
              <SelectContent>
                {draft.commands.map(c => (
                  <SelectItem
                    key={c.id}
                    value={c.id}
                  >
                    {c.label || "Untitled command"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </>
        )}
        {s.kind === "wait" && (
          <>
            <p className="text-xs font-medium text-muted-foreground">Wait (seconds)</p>
            <Input
              type="number"
              min={1}
              value={s.seconds}
              aria-label="Wait seconds"
              onChange={e => updateStep(
                index,
                {
                  ...s,
                  seconds: Number(e.target.value),
                },
              )}
            />
          </>
        )}
        {s.kind === "action" && (
          <>
            <p className="text-xs font-medium text-muted-foreground">Installer Action</p>
            <Input
              value={s.instruction}
              placeholder="e.g. Switch the ignition on"
              aria-label="Installer instruction"
              onChange={e => updateStep(
                index,
                {
                  ...s,
                  instruction: e.target.value,
                },
              )}
            />
          </>
        )}
      </div>
      <div className="flex shrink-0 gap-1">
        <Button
          size="icon"
          variant="ghost"
          aria-label="Move up"
          onClick={() => moveStep(
            index,
            index - 1,
          )}
        >
          <ArrowUp className="h-4 w-4" />
        </Button>
        <Button
          size="icon"
          variant="ghost"
          aria-label="Move down"
          onClick={() => moveStep(
            index,
            index + 1,
          )}
        >
          <ArrowDown className="h-4 w-4" />
        </Button>
        <Button
          size="icon"
          variant="ghost"
          aria-label="Remove step"
          onClick={() => set(
            "sequence",
            draft.sequence.filter((_, i) => i !== index),
          )}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );

  const troubleshooting = (() => {
    const used = new Set(draft.sequence.flatMap(s => (s.kind === "command" ? [s.commandId] : [])));
    return draft.commands.filter(c => !used.has(c.id));
  })();

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
    >
      <DialogContent className="max-h-[92vh] max-w-4xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{model ? `Edit ${model.model}` : "Add Device Model"}</DialogTitle>
          <DialogDescription>
            {approved
              ? "Changes to an approved model are saved as a new version for platform approval. Installers keep using the current version until then."
              : "Describe the model, its commands and setup sequence, then submit it for platform approval."}
          </DialogDescription>
        </DialogHeader>
        {model?.status === "Rejected" && model.rejectionReason && (
          <Alert variant="destructive">
            <CircleAlert className="h-4 w-4" />
            <AlertDescription>
              Rejected:
              {" "}
              {model.rejectionReason}
            </AlertDescription>
          </Alert>
        )}
        <ol
          className="flex flex-wrap gap-2 border-y py-3"
          aria-label="Steps"
        >
          {MODEL_STEPS.map((label, i) => (
            <li
              key={label}
              aria-current={i === step ? "step" : undefined}
              className={cn(
                "flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium",
                i === step ? "bg-primary/10 text-primary" : i < step ? "bg-success/10 text-success" : "text-muted-foreground",
              )}
            >
              <span className="tabular-nums">
                0
                {i + 1}
              </span>
              {label}
            </li>
          ))}
        </ol>

        <div>
          {step === 0 && (
            <div className="space-y-5 pt-2">
              <section className="space-y-3">
                <h3 className="font-semibold">Basic Information</h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  {([
                    [
                      "brand",
                      "Brand",
                    ],
                    [
                      "manufacturer",
                      "Manufacturer",
                    ],
                    [
                      "model",
                      "Model Name",
                    ],
                  ] as [TextKey, string][]).map(([
                    key,
                    label,
                  ]) => (
                    <div
                      key={key}
                      className="space-y-1.5"
                    >
                      <Label htmlFor={`m-${key}`}>
                        {label}
                        {" "}
                        (Required)
                      </Label>
                      <Input
                        id={`m-${key}`}
                        value={draft[key]}
                        onChange={e => set(
                          key,
                          e.target.value,
                        )}
                      />
                    </div>
                  ))}
                  <div className="space-y-1.5">
                    <Label>Device Type</Label>
                    <Select
                      value={draft.deviceType}
                      onValueChange={v => set(
                        "deviceType",
                        v,
                      )}
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {DEVICE_TYPES.map(t => (
                          <SelectItem
                            key={t}
                            value={t}
                          >
                            {t}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </section>
              <section className="space-y-3">
                <h3 className="font-semibold">Features</h3>
                <div className="grid gap-2 sm:grid-cols-4">
                  {MODEL_FEATURES.map(f => (
                    <label
                      key={f}
                      className="flex items-center gap-2 text-sm"
                    >
                      <Checkbox
                        checked={draft.features.includes(f)}
                        onCheckedChange={on => set(
                          "features",
                          on ? [
                            ...draft.features,
                            f,
                          ] : draft.features.filter(x => x !== f),
                        )}
                      />
                      {f}
                    </label>
                  ))}
                </div>
              </section>
              <section className="space-y-3">
                <h3 className="font-semibold">Device Media</h3>
                <Input
                  type="file"
                  accept="image/*"
                  multiple
                  aria-label="Device photos"
                  onChange={e => addPhotos(e.target.files)}
                />
                {!!draft.photos.length && (
                  <div className="flex gap-2">
                    {draft.photos.map((src, i) => (
                      <button
                        // eslint-disable-next-line react/no-array-index-key -- photos are data URLs with no id
                        key={i}
                        type="button"
                        onClick={() => set(
                          "photos",
                          draft.photos.filter((_, j) => j !== i),
                        )}
                        className="relative"
                      >
                        <img
                          src={src}
                          alt={`Device photo ${i + 1}`}
                          className="h-16 w-16 rounded-lg object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
                <p className="text-xs text-muted-foreground">Up to 4 photos. Click a photo to remove it.</p>
              </section>
              <section className="space-y-3">
                <h3 className="font-semibold">Installation Information</h3>
                <div className="space-y-1.5">
                  <Label htmlFor="m-wiring">Wiring Notes</Label>
                  <Textarea
                    id="m-wiring"
                    value={draft.wiringNotes}
                    onChange={e => set(
                      "wiringNotes",
                      e.target.value,
                    )}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="m-guide">Installation Guide</Label>
                  <Textarea
                    id="m-guide"
                    value={draft.installGuide}
                    placeholder="Write the steps, or attach a PDF below"
                    onChange={e => set(
                      "installGuide",
                      e.target.value,
                    )}
                  />
                  <Input
                    type="file"
                    accept="application/pdf"
                    aria-label="Installation guide PDF"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      // ponytail: only the file name is kept until a document upload endpoint exists.
                      if (file) {
                        set(
                          "installGuide",
                          `${draft.installGuide}${draft.installGuide ? "\n" : ""}[PDF attached: ${file.name}]`,
                        );
                      }
                    }}
                  />
                </div>
              </section>
              <section className="space-y-3">
                <h3 className="font-semibold">Security</h3>
                <div className="space-y-1.5 sm:w-1/2">
                  <Label htmlFor="m-pass">SMS Password (if required)</Label>
                  {/* A real password input makes the browser treat Model Name as a login username. */}
                  <div className="relative">
                    <Input
                      id="m-pass"
                      type="text"
                      autoComplete="off"
                      spellCheck={false}
                      data-1p-ignore
                      data-lpignore="true"
                      className={cn(
                        "pr-10",
                        !showPassword && "[-webkit-text-security:disc]",
                      )}
                      placeholder={(model?.pendingRevision ?? model)?.smsPasswordSet ? "Saved. Leave blank to keep it" : undefined}
                      value={draft.smsPassword}
                      onChange={e => set(
                        "smsPassword",
                        e.target.value,
                      )}
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? "Hide SMS password" : "Show SMS password"}
                      className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground hover:text-foreground"
                      onClick={() => setShowPassword(shown => !shown)}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              </section>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-3 pt-2">
              {!!missingPurposes.length && (
                <Alert data-testid="missing-required-purposes">
                  <CircleAlert className="h-4 w-4 text-warning" />
                  <AlertDescription>
                    {`Add commands for: ${missingPurposes.map(p => COMMAND_PURPOSE_LABELS[p]).join(", ")}. The platform cannot approve this model until every required command is saved.`}
                  </AlertDescription>
                </Alert>
              )}
              <div
                className="space-y-1 text-xs text-muted-foreground"
                data-testid="platform-placeholders"
              >
                <p>The platform fills these placeholders when the command is sent. Installers type any other placeholder on site.</p>
                <ul className="space-y-0.5">
                  {PLATFORM_COMMAND_PLACEHOLDERS.map(p => (
                    <li key={p}>
                      <code className="font-mono">{p}</code>
                      {placeholderNote(
                        p,
                        model?.platformValues ?? platformDefaults,
                      )}
                    </li>
                  ))}
                </ul>
              </div>
              {!draft.commands.length && (
                <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
                  No commands yet. Add the SMS commands installers will send to this model.
                </p>
              )}
              {draft.commands.map(c => (
                <div
                  key={c.id}
                  className="space-y-2 rounded-xl border p-3"
                >
                  <div className="grid gap-2 sm:grid-cols-3">
                    <Input
                      aria-label="Command label"
                      placeholder="Command Label"
                      value={c.label}
                      onChange={e => updateCommand(
                        c.id,
                        { label: e.target.value },
                      )}
                    />
                    <Select
                      value={c.purpose}
                      onValueChange={purpose => updateCommand(
                        c.id,
                        { purpose: purpose as PartnerCommandPurpose },
                      )}
                    >
                      <SelectTrigger aria-label="Purpose"><SelectValue placeholder="Purpose" /></SelectTrigger>
                      <SelectContent>
                        {PARTNER_COMMAND_PURPOSES.map(p => (
                          <SelectItem
                            key={p}
                            value={p}
                          >
                            {COMMAND_PURPOSE_LABELS[p]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Input
                      aria-label="Description"
                      placeholder="Description (optional)"
                      value={c.description}
                      onChange={e => updateCommand(
                        c.id,
                        { description: e.target.value },
                      )}
                    />
                  </div>
                  <Textarea
                    aria-label="Command text"
                    placeholder="Command Text"
                    className="font-mono text-xs"
                    value={c.text}
                    aria-invalid={isLocationCommand(c.text) || undefined}
                    onChange={e => updateCommand(
                      c.id,
                      { text: e.target.value },
                    )}
                  />
                  {isLocationCommand(c.text) && <p className="text-xs text-destructive">{LOCATION_COMMAND_ERROR}</p>}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs text-muted-foreground">Insert variable:</span>
                    {[
                      ...BUILT_IN_VARIABLES,
                      ...variables.map(v => v.name),
                    ].map(v => (
                      <Button
                        key={v}
                        size="sm"
                        variant="outline"
                        className="h-7 font-mono text-xs"
                        onClick={() => updateCommand(
                          c.id,
                          { text: c.text + v },
                        )}
                      >
                        {v}
                      </Button>
                    ))}
                    <Button
                      size="sm"
                      variant="outline"
                      className="ml-auto h-7"
                      onClick={() => setVariableDraft({
                        commandId: c.id,
                        name: "",
                        value: "",
                      })}
                    >
                      <Plus className="mr-1 h-3.5 w-3.5" />
                      Add Variable
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 text-destructive"
                      onClick={() => set(
                        "commands",
                        draft.commands.filter(x => x.id !== c.id),
                      )}
                    >
                      <Trash2 className="mr-1 h-3.5 w-3.5" />
                      Remove
                    </Button>
                  </div>
                  {variableDraft?.commandId === c.id && (
                    <div className="space-y-2 rounded-xl bg-muted/50 p-3">
                      <p className="text-xs text-muted-foreground">
                        Name the new variable and give the value it stands for. It joins the list above for every command on this model.
                      </p>
                      <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto_auto]">
                        <Input
                          aria-label="Variable name"
                          placeholder="Variable name, e.g. report_interval"
                          className="font-mono text-xs"
                          value={variableDraft.name}
                          autoFocus
                          onChange={e => setVariableDraft({
                            ...variableDraft,
                            name: e.target.value,
                            error: undefined,
                          })}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              addVariable();
                            }
                          }}
                        />
                        <Input
                          aria-label="Variable value"
                          placeholder="Value, e.g. 30"
                          className="text-xs"
                          value={variableDraft.value}
                          onChange={e => setVariableDraft({
                            ...variableDraft,
                            value: e.target.value,
                            error: undefined,
                          })}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              addVariable();
                            }
                          }}
                        />
                        <Button
                          size="sm"
                          onClick={addVariable}
                        >
                          Add
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setVariableDraft(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                      {variableDraft.error && <p className="text-xs text-destructive">{variableDraft.error}</p>}
                    </div>
                  )}
                </div>
              ))}
              <Button
                variant="outline"
                onClick={() => set(
                  "commands",
                  [
                    ...draft.commands,
                    {
                      id: newId("c"),
                      label: "",
                      text: "",
                      purpose: missingPurposes[0] ?? "other",
                      description: "",
                    },
                  ],
                )}
              >
                <Plus className="mr-1 h-4 w-4" />
                Add Command
              </Button>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3 pt-2">
              {fixedStep(
                1,
                "Start: device linked to vehicle",
              )}
              {draft.sequence.map(sequenceStep)}
              {fixedStep(
                draft.sequence.length + 2,
                "End: wait for device report, then confirmed",
              )}
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!draft.commands.length}
                  onClick={() => addStep("command")}
                >
                  <Send className="mr-1 h-4 w-4" />
                  Send Command
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => addStep("wait")}
                >
                  <Clock className="mr-1 h-4 w-4" />
                  Wait
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => addStep("action")}
                >
                  <Hand className="mr-1 h-4 w-4" />
                  Installer Action
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">Drag steps, or use the arrows, to reorder them.</p>
              <div className="space-y-2 rounded-xl border p-3">
                <p className="text-sm font-semibold">Troubleshooting Commands</p>
                <p className="text-xs text-muted-foreground">
                  Commands in your library that are not part of the setup sequence. Installers can send these one at a time on site when a device needs extra help.
                </p>
                {troubleshooting.length
                  ? (
                      <div className="flex flex-wrap gap-1.5">
                        {troubleshooting.map(c => (
                          <ToneBadge
                            key={c.id}
                            variant="secondary"
                            tone={false}
                          >
                            {c.label || "Untitled command"}
                          </ToneBadge>
                        ))}
                      </div>
                    )
                  : <p className="text-xs text-muted-foreground">None yet. Add more commands in the Command Library, such as Check GPS or Reboot.</p>}
              </div>
              {problems.length
                ? (
                    <Alert variant="destructive">
                      <CircleAlert className="h-4 w-4" />
                      <AlertDescription>
                        <ul className="list-disc space-y-0.5 pl-4">
                          {problems.map(p => <li key={p}>{p}</li>)}
                        </ul>
                      </AlertDescription>
                    </Alert>
                  )
                : (
                    <Alert>
                      <CircleCheck className="h-4 w-4 text-success" />
                      <AlertDescription>The setup sequence passes all checks.</AlertDescription>
                    </Alert>
                  )}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-2 pt-2">
              <p className="text-sm text-muted-foreground">Sample values are shown in place of variables.</p>
              <ol className="space-y-2 text-sm">
                <li className="rounded-xl border p-3">1. Device linked to vehicle</li>
                {draft.sequence.map((s, i) => {
                  const command = s.kind === "command" ? draft.commands.find(c => c.id === s.commandId) : undefined;
                  return (
                    <li
                      key={s.id}
                      className="rounded-xl border p-3"
                    >
                      {i + 2}
                      .
                      {" "}
                      {s.kind === "command"
                        ? (
                            <>
                              <span className="font-medium">{command?.label || "No command selected"}</span>
                              <code className="mt-1 block break-all rounded bg-muted px-2 py-1 text-xs">
                                {command ? withSampleValues(
                                  command.text,
                                  variables,
                                ) : "-"}
                              </code>
                            </>
                          )
                        : s.kind === "wait"
                          ? `Wait ${s.seconds} seconds`
                          : `Installer: ${s.instruction || "-"}`}
                    </li>
                  );
                })}
                <li className="rounded-xl border p-3">
                  {draft.sequence.length + 2}
                  . Wait for device report, then confirmed
                </li>
              </ol>
            </div>
          )}

          {saveError && (
            <Alert
              variant="destructive"
              className="mt-4"
              data-testid="model-save-error"
            >
              <CircleAlert className="h-4 w-4" />
              <AlertDescription>{saveError}</AlertDescription>
            </Alert>
          )}
          {showProblems && step < 2 && !!currentStepProblems.length && (
            <Alert
              variant="destructive"
              className="mt-4"
            >
              <CircleAlert className="h-4 w-4" />
              <AlertDescription>
                <ul className="list-disc space-y-0.5 pl-4">
                  {currentStepProblems.map(p => <li key={p}>{p}</li>)}
                </ul>
              </AlertDescription>
            </Alert>
          )}
        </div>

        <DialogFooter className="gap-2 sm:justify-between">
          <div>
            {step > 0 && (
              <Button
                variant="outline"
                onClick={() => {
                  setShowProblems(false);
                  setStep(step - 1);
                }}
              >
                Back
              </Button>
            )}
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            {!approved && (
              <Button
                variant="outline"
                onClick={() => save(false)}
              >
                Save as Draft
              </Button>
            )}
            {step < MODEL_STEPS.length - 1
              ? (
                  <Button
                    onClick={next}
                    disabled={step === 2 && !!problems.length}
                  >
                    Next
                  </Button>
                )
              : (
                  <Button
                    onClick={() => save(true)}
                    disabled={!!problems.length}
                  >
                    {approved ? "Submit New Version" : "Submit for Approval"}
                  </Button>
                )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
