import type { UserRole } from "@truckmoov/api/auth";
import type { ElementType } from "react";
import {
  ClipboardList, Cpu,
} from "lucide-react";

export type DevicesTab = {
  to: string;
  label: string;
  icon: ElementType;
  end: boolean;
  /** Roles that don't see the tab. */
  hiddenFor?: UserRole[];
};

// Order, labels and icons follow the design app's tab bar.
export const DEVICES_TABS: DevicesTab[] = [
  {
    // Aggregator admins have no device list of their own, only the requests.
    to: "/devices", label: "Devices", icon: Cpu, end: true, hiddenFor: ["AGGREGATOR_ADMIN"],
  },
  {
    to: "/devices/requests", label: "Device Requests", icon: ClipboardList, end: true,
  },
];
