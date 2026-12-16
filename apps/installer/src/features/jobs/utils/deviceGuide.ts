import type { InstallerDeviceCommandSend } from "@truckmoov/api/auth";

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
