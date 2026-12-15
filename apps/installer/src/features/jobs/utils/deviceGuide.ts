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

/** A saved step as the installer reads it, with the command text a "Send command" step sends. */
export function describeStep(step: string, commands: InstallerDeviceGuide["commands"]) {
  const name = /^Send command: (.+)$/.exec(step)?.[1];
  const command = name ? commands.find(c => c.name === name) : undefined;
  return {
    text: step.replace(
      /^Installer action: /,
      "",
    ),
    command: command?.command ?? null,
  };
}
