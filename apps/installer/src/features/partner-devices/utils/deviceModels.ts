import type {
  PartnerCommandPurpose, PlatformValue,
} from "@truckmoov/api/auth/device-partner";
import type {
  DeviceModel, ModelCommand, ModelDraft, ModelSequenceStep, ModelStatus, ModelVariable,
} from "@/shared/utils/partnerDemoSeed";
import {
  isLocationCommand, LOCATION_COMMAND_ERROR, PLATFORM_COMMAND_PLACEHOLDERS, platformValueText,
} from "@truckmoov/api/auth/device-partner";

export const DEVICE_TYPES = [
  "Vehicle Tracker",
  "OBD Tracker",
  "Asset Tracker",
  "Video Telematics",
];

export const MODEL_FEATURES = [
  "OBD",
  "Fuel Monitoring",
  "SOS",
  "Immobiliser",
  "CAN Bus",
  "Temperature Sensor",
  "Bluetooth",
];

/** Variables every command can use; the platform fills them in when the command is sent. */
export const BUILT_IN_VARIABLES: string[] = [...PLATFORM_COMMAND_PLACEHOLDERS];

const SAMPLE_VALUES: Record<string, string> = {
  "{server_address}": "gw.fleetpro.ng",
  "{server_port}": "5027",
  "{imei}": "359339075123456",
  "{password}": "••••",
  "{interval_moving}": "30",
  "{interval_parked}": "300",
  "{heartbeat_minutes}": "3",
  "{apn}": "web.gprs.mtnnigeria.net",
};

const PLACEHOLDER_NOTES: Record<string, string> = {
  "{server_address}": "FleetPro's server, never shown",
  "{server_port}": "FleetPro's server port, never shown",
  "{imei}": "the device's IMEI",
  "{password}": "only if this model uses an SMS password",
};

/** " — 30 seconds (recommended; 10–60)" for a platform value, else what the platform puts there. */
export function placeholderNote(placeholder: string, values: PlatformValue[] = []) {
  const value = values.find(v => `{${v.key}}` === placeholder);
  if (value)
    return ` — ${platformValueText(value)}`;
  const note = PLACEHOLDER_NOTES[placeholder];
  return note ? ` — ${note}` : "";
}

const TYPED_IP = /\b(?:\d{1,3}\.){3}\d{1,3}\b/;

export const MODEL_STEPS = [
  "Model Details",
  "Command Library",
  "Setup Sequence",
  "Preview",
];

export const EMPTY_MODEL_DRAFT: ModelDraft = {
  brand: "",
  manufacturer: "",
  model: "",
  deviceType: DEVICE_TYPES[0],
  features: [],
  photos: [],
  wiringNotes: "",
  installGuide: "",
  smsPassword: "",
  commands: [],
  sequence: [],
  variables: [],
};

/** The usual GT06-style command for each purpose; the partner edits what differs for their model. */
export const COMMAND_TEMPLATES: Record<PartnerCommandPurpose, {
  label: string; text: string;
}> = {
  server_setup: {
    label: "Set server", text: "SERVER,0,{server_address},{server_port},0#",
  },
  reporting_interval: {
    label: "Set reporting interval", text: "TIMER,{interval_moving},{interval_parked}#",
  },
  heartbeat: {
    label: "Set heartbeat", text: "HBT,{heartbeat_minutes}#",
  },
  apn: {
    label: "Set APN", text: "APN,{apn}#",
  },
  settings_read: {
    label: "Read settings", text: "PARAM#",
  },
  restart: {
    label: "Restart device", text: "RESET#",
  },
  engine_cut: {
    label: "Cut engine", text: "RELAY,1#",
  },
  engine_restore: {
    label: "Restore engine", text: "RELAY,0#",
  },
  other: {
    label: "", text: "",
  },
};

/** The installer's setup order, filled in for a new model. */
const STARTER_PURPOSES: PartnerCommandPurpose[] = [
  "heartbeat",
  "reporting_interval",
  "apn",
  "server_setup",
];

function shortId(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(
    2,
    8,
  )}`;
}

export function templateCommand(purpose: PartnerCommandPurpose): ModelCommand {
  return {
    id: shortId("c"), purpose, description: "", ...COMMAND_TEMPLATES[purpose],
  };
}

/** A new model starts with the required commands and the setup sequence already in place. */
export function starterDraft(): ModelDraft {
  const commands = STARTER_PURPOSES.map(templateCommand);
  return {
    ...EMPTY_MODEL_DRAFT,
    commands,
    sequence: commands.map(c => ({
      id: shortId("s"), kind: "command" as const, commandId: c.id,
    })),
  };
}

/** Picking a purpose swaps in its template unless the partner already typed their own text. */
export function withPurpose(command: ModelCommand, purpose: PartnerCommandPurpose): ModelCommand {
  const old = COMMAND_TEMPLATES[command.purpose];
  const next = COMMAND_TEMPLATES[purpose];
  return {
    ...command,
    purpose,
    label: !command.label.trim() || command.label === old.label ? next.label : command.label,
    text: !command.text.trim() || command.text === old.text ? next.text : command.text,
  };
}

/** The draft to edit: a pending revision wins over the live model. */
export function draftFromModel(model: DeviceModel | null): ModelDraft {
  const source = model?.pendingRevision ?? model;
  if (!source)
    return starterDraft();
  return {
    brand: source.brand,
    manufacturer: source.manufacturer,
    model: source.model,
    deviceType: source.deviceType,
    features: source.features,
    photos: source.photos,
    wiringNotes: source.wiringNotes,
    installGuide: source.installGuide,
    smsPassword: source.smsPassword,
    commands: source.commands,
    sequence: source.sequence,
    variables: source.variables ?? [],
  };
}

/** Problems with a command library and setup sequence, deduplicated. */
export function sequenceProblems(commands: ModelCommand[], sequence: ModelSequenceStep[]): string[] {
  const problems: string[] = [];
  commands.forEach((c) => {
    if (!c.label.trim() || !c.text.trim())
      problems.push(`Command "${c.label || "Untitled"}" needs a label and command text.`);
    if (TYPED_IP.test(c.text))
      problems.push(`Command "${c.label || "Untitled"}" contains a typed IP address. Use {server_address} instead.`);
    if (isLocationCommand(c.text))
      problems.push(`Command "${c.label || "Untitled"}": ${LOCATION_COMMAND_ERROR}.`);
  });
  const sent = sequence.flatMap(step => (step.kind === "command" ? commands.filter(c => c.id === step.commandId) : []));
  if (!sent.some(c => c.text.includes("{server_address}") && c.text.includes("{server_port}")))
    problems.push("The setup sequence must send at least one command that uses both {server_address} and {server_port}.");
  sequence.forEach((step) => {
    if (step.kind === "command" && !commands.some(c => c.id === step.commandId))
      problems.push("A Send Command step has no command selected.");
    if (step.kind === "wait" && !(step.seconds > 0))
      problems.push("Wait steps need a duration greater than zero.");
    if (step.kind === "action" && !step.instruction.trim())
      problems.push("Installer Action steps need an instruction.");
  });
  return [...new Set(problems)];
}

/** What blocks moving on from wizard step `step`. */
export function stepProblems(step: number, draft: ModelDraft): string[] {
  if (step === 0)
    return draft.brand.trim() && draft.manufacturer.trim() && draft.model.trim() ? [] : ["Brand, manufacturer and model name are required."];
  const problems = sequenceProblems(
    draft.commands,
    draft.sequence,
  );
  if (step === 1)
    return draft.commands.length ? problems.filter(p => p.startsWith("Command \"")) : ["Add at least one command before continuing."];
  return problems;
}

/** A command with sample values in place of its variables. */
export function withSampleValues(text: string, variables: ModelVariable[] = []): string {
  const builtIn = BUILT_IN_VARIABLES.reduce(
    (t, v) => t.split(v).join(SAMPLE_VALUES[v]),
    text,
  );
  return variables.reduce(
    (t, v) => t.split(v.name).join(v.value),
    builtIn,
  );
}

/** Validate a new variable typed into the Command Library. */
export function parseVariable(name: string, value: string, existing: ModelVariable[]): { variable: ModelVariable } | { error: string } {
  const key = name.trim().replace(
    /^\{|\}$/g,
    "",
  ).trim().toLowerCase().replace(
    /[\s-]+/g,
    "_",
  );
  if (!key)
    return { error: "Enter a variable name." };
  if (!/^[a-z]\w*$/.test(key))
    return { error: "Use letters, numbers and underscores only, starting with a letter." };
  const token = `{${key}}`;
  if (BUILT_IN_VARIABLES.includes(token) || existing.some(v => v.name === token))
    return { error: `${token} is already in the list.` };
  if (!value.trim())
    return { error: "Enter the value this variable stands for." };
  if (TYPED_IP.test(value))
    return { error: "Server addresses cannot be typed. Use {server_address} instead." };
  return {
    variable: {
      name: token,
      value: value.trim(),
    },
  };
}

/** The approval status shown in Stock by Model (drafts and blocked models fold in). */
export function modelStatusLabel(status: ModelStatus): "Approved" | "Rejected" | "Waiting for Approval" {
  if (status === "Approved")
    return "Approved";
  return status === "Rejected" || status === "Blocked" ? "Rejected" : "Waiting for Approval";
}

export const MODEL_STATUS_FILTERS = [
  "Waiting for Approval",
  "Approved",
  "Rejected",
];
