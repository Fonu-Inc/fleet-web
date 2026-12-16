import type { InstallerDeviceGuide } from "@truckmoov/api/auth";

const FEATURE_LABEL: Record<string, string> = {
  obd: "OBD",
  sos: "SOS",
  can_bus: "CAN Bus",
  fuel_monitoring: "Fuel Monitoring",
  temperature_sensor: "Temperature Sensor",
  immobiliser: "Immobiliser",
  bluetooth: "Bluetooth",
};

export const DEFAULT_SEQUENCE = [
  "Start: device linked to vehicle",
  "End: wait for device report, then confirmed",
];

export function featureLabel(feature: string) {
  return FEATURE_LABEL[feature] ?? feature.replace(
    /_/g,
    " ",
  );
}

/** A saved step as the installer reads it, with the saved command a "Send command" step sends and a wait's length. */
export function describeStep(step: string, commands: InstallerDeviceGuide["commands"]) {
  const name = /^Send command: (.+)$/.exec(step)?.[1];
  const saved = name ? commands.find(c => c.name === name) : undefined;
  const wait = /^Wait (\d+) seconds?$/i.exec(step.trim())?.[1];
  return {
    text: step.replace(
      /^Installer action: /,
      "",
    ),
    command: saved?.command ?? null,
    saved: saved ?? null,
    waitSeconds: wait ? Number(wait) : null,
  };
}

/** "server_port" as a field label: "Server port". */
export function inputLabel(name: string) {
  const words = name.replace(
    /_/g,
    " ",
  );
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Whether tapping a command needs the dialog first: values to type, or no SIM number known yet. */
export function needsDetails(command: { inputs?: string[] }, simNumber: string | null) {
  return !!command.inputs?.length || !simNumber;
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
