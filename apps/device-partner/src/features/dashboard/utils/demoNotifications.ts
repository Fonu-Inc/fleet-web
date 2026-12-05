import { subMinutes } from "@truckmoov/app-core/utils/time-utils";

export type DemoNotification = {
  id: string;
  type: "security" | "alert" | "payment" | "tenant_created" | "device_provisioned" | "sim_activated" | "system";
  severity: "error" | "warning" | "success" | "info";
  title: string;
  message: string;
  timestamp: Date | null;
  read: boolean;
};

function at(minutesAgo: number) {
  return subMinutes(
    new Date(),
    minutesAgo,
  );
}

/**
 * ponytail: mock data from fleetflow parity port — wire to packages/api.
 * The design app has no device partner set: its bell falls back to the fleet provider
 * notifications, so this is that list as shown there.
 */
export const DEMO_NOTIFICATIONS: DemoNotification[] = [
  {
    id: "fp-1", type: "alert", severity: "warning", title: "Vehicle Geofence Exit", message: "TRK-204 left Lagos depot zone.", timestamp: at(4), read: false,
  },
  {
    id: "fp-2", type: "device_provisioned", severity: "success", title: "New Device Online", message: "GT06-998812 reporting telemetry.", timestamp: at(18), read: false,
  },
  {
    id: "fp-3", type: "alert", severity: "error", title: "Harsh Braking Detected", message: "Driver Adewale Musa flagged on TRK-117.", timestamp: at(40), read: false,
  },
  {
    id: "fp-4", type: "system", severity: "info", title: "Maintenance Due", message: "TRK-209 service interval reached (15,000 km).", timestamp: at(150), read: true,
  },
  {
    id: "fp-5", type: "payment", severity: "success", title: "Settlement Paid", message: "Weekly driver settlement ₦1.2M processed.", timestamp: at(360), read: true,
  },
];
