import type { InstallerUnitLive } from "@truckmoov/api/auth";

export const CARRIER_BLOCKED_MESSAGE = "This tracker is not using a TruckMoov MTN SIM, so it has been blocked. Fit an MTN SIM supplied for TruckMoov.";

export const onOff = (value: boolean | null, yes: string, no: string) => (value === null ? "Not reported yet" : value ? yes : no);

function seconds(value: number) {
  return value >= 120 && value % 60 === 0 ? `${value / 60} min` : `${value}s`;
}

export function connectionText(live: Pick<InstallerUnitLive, "connected" | "onPermanentPort">) {
  if (!live.connected)
    return "Not connected yet";
  return live.onPermanentPort === false ? "Connected to TruckMoov (setting up)" : "Connected to TruckMoov";
}

export function simNetwork(live: Pick<InstallerUnitLive, "carrier" | "carrierBlocked">) {
  if (live.carrierBlocked)
    return "Blocked";
  if (live.carrier === "mtn")
    return "MTN";
  return live.carrier === "other" ? "Not MTN" : "Not known yet";
}

export function intervalText(live: Pick<InstallerUnitLive, "observedIntervalSeconds" | "expectedIntervalSeconds">) {
  const expected = `expected ${seconds(live.expectedIntervalSeconds.moving)} moving, ${seconds(live.expectedIntervalSeconds.parked)} parked`;
  return live.observedIntervalSeconds === null
    ? `Not measured yet (${expected})`
    : `Every ${seconds(live.observedIntervalSeconds)} (${expected})`;
}
