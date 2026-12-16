import type {
  InstallerDeviceCommandSend, InstallerSetupStep,
} from "@truckmoov/api/auth";

const FEATURE_LABEL: Record<string, string> = {
  obd: "OBD",
  sos: "SOS",
  can_bus: "CAN Bus",
  fuel_monitoring: "Fuel Monitoring",
  temperature_sensor: "Temperature Sensor",
  immobiliser: "Immobiliser",
  bluetooth: "Bluetooth",
};

export function featureLabel(feature: string) {
  return FEATURE_LABEL[feature] ?? feature.replace(
    /_/g,
    " ",
  );
}

/** Whether a setup step was already opened on the installer's phone; the server-setup send is logged as "Server settings". */
export function stepSent(step: {
  name: string; purpose?: string;
}, sends: Pick<InstallerDeviceCommandSend, "command" | "status">[]) {
  return sends.some(s => s.status !== "failed"
    && (s.command === step.name || (step.purpose === "server_setup" && s.command === "Server settings")));
}

type StepValue = NonNullable<InstallerSetupStep["values"]>[number];

const amount = (v: StepValue) => (v.unit ? `${v.value} ${v.unit}` : String(v.value));

/** What a setup step sets, in plain words, from the platform values it carries. */
export function stepSetsText(values: StepValue[] = []) {
  const byKey = new Map(values.map(v => [
    v.key,
    v,
  ]));
  const parts: string[] = [];
  const moving = byKey.get("interval_moving");
  const parked = byKey.get("interval_parked");
  if (moving && parked)
    parts.push(`Sets reporting to every ${amount(moving)} while moving and every ${amount(parked)} while parked`);
  else if (moving)
    parts.push(`Sets reporting to every ${amount(moving)} while moving`);
  else if (parked)
    parts.push(`Sets reporting to every ${amount(parked)} while parked`);
  const heartbeat = byKey.get("heartbeat_minutes");
  if (heartbeat)
    parts.push(`Heartbeat every ${amount(heartbeat)}`);
  const apn = byKey.get("apn");
  if (apn)
    parts.push(`Sets the APN to ${apn.value}`);
  values
    .filter(v => ![
      "interval_moving",
      "interval_parked",
      "heartbeat_minutes",
      "apn",
    ].includes(v.key))
    .forEach(v => parts.push(`${v.label}: ${amount(v)}`));
  return parts.join(". ");
}

/** The expected format of a value the installer types, as an example. */
export function inputHint(name: string) {
  const key = name.toLowerCase();
  if (key.includes("apn"))
    return "e.g. web.gprs.mtnnigeria.net";
  if (key.includes("minute"))
    return "Minutes, e.g. 3";
  if (key.includes("interval") || key.includes("second"))
    return "Seconds, e.g. 30";
  if (key.includes("phone") || key.includes("number") || key.includes("sos"))
    return "Phone number, e.g. 0803 123 4567";
  if (key.includes("timezone"))
    return "Hours from GMT, e.g. 1";
  if (key.includes("speed"))
    return "km/h, e.g. 80";
  return `As written in the device manual for ${inputLabel(name).toLowerCase()}`;
}

/** "server_port" as a field label: "Server port". */
export function inputLabel(name: string) {
  const words = name.replace(
    /_/g,
    " ",
  );
  return words.charAt(0).toUpperCase() + words.slice(1);
}

const PLATFORM_ONLY_INPUTS = new Set([
  "server_address",
  "server_ip",
  "server_host",
  "server_port",
  "port",
  "password",
  "sms_password",
]);

/** The values the installer may type: never the server's address or port, nor a password. */
export function typedInputs(inputs: string[] = []) {
  return inputs.filter(name => !PLATFORM_ONLY_INPUTS.has(name.toLowerCase()));
}

/** Whether tapping a command needs the dialog first: values to type, or no SIM number known yet. */
export function needsDetails(command: { inputs?: string[] }, simNumber: string | null) {
  return !!typedInputs(command.inputs).length || !simNumber;
}

/** The saved guide for a device's model, matched on manufacturer and model, case-insensitive. */
export function guideForDevice<G extends {
  manufacturer: string; model: string;
}>(
  guides: G[] | null | undefined,
  device: {
    manufacturer: string; model: string;
  } | null | undefined,
) {
  if (!device)
    return undefined;
  const key = `${device.manufacturer}|${device.model}`.toLowerCase();
  return guides?.find(g => `${g.manufacturer}|${g.model}`.toLowerCase() === key);
}
