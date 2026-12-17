import type { DeviceInsightsDigest } from "@truckmoov/api/fleet";
import {
  render, screen,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import {
  describe, expect, it, vi,
} from "vitest";

import { DeviceSummaryView } from "./DeviceSummaryView";

const { state } = vi.hoisted(() => ({
  state: {
    asked: "", devices: undefined as unknown, states: undefined as unknown,
  },
}));

const digest: DeviceInsightsDigest = {
  id: "dig-1",
  day: "2026-12-16",
  timeZone: "Africa/Lagos",
  createdAt: "2026-12-16T19:00:00.000Z",
  totals: {
    trackers: 1,
    online: 1,
    offline: 0,
    neverReported: 0,
    vehiclesMoved: 1,
    vehiclesParked: 0,
    distanceKm: 6.4,
    drivingMinutes: 95,
    idleMinutes: 3,
    trips: 3,
    violations: 9,
    alarms: 1,
  },
  issues: [
    {
      kind: "no_gps", vehicleId: "v1", vehicleLabel: "Lexus RX350 APP178JS", deviceId: "d1", detail: "Its latest report had no satellite fix",
    },
  ],
  vehicles: [
    {
      vehicleId: "v1",
      vehicleLabel: "Lexus RX350 APP178JS",
      trackerStatus: "online",
      distanceKm: 6.4,
      drivingMinutes: 95,
      idleMinutes: 3,
      trips: 3,
      imei: "860000000000001",
      lastSeen: "2026-12-16T18:58:00.000Z",
      batteryLevel: 80,
      externalPower: true,
      gpsFix: false,
      violations: 9,
      violationsByType: { overspeeding: 9 },
      alarms: 1,
      alarmsByType: { power_cut: 1 },
    },
  ],
};

vi.mock(
  "@tanstack/react-query",
  () => ({ useQuery: ({ queryKey }: { queryKey: string[] }) => ({ data: queryKey[0] === "devices" ? state.devices : state.states }) }),
);

vi.mock(
  "@truckmoov/api/tracking",
  () => ({ getVehicleStateQueryOptions: () => ({ queryKey: ["states"] }) }),
);

vi.mock(
  "@truckmoov/api/fleet",
  () => ({
    getAllDevicesQueryOptions: () => ({ queryKey: ["devices"] }),
    useFleetInsights: () => ({ data: { data: [] } }),
    useDeviceInsightDigests: () => ({
      isPending: false, data: { data: [digest] },
    }),
    useDeviceInsightDigest: (day: string) => {
      state.asked = day;
      return {
        isPending: false, data: { data: digest },
      };
    },
  }),
);

describe(
  "deviceSummaryView",
  () => {
    it(
      "opens the day from the link and shows each vehicle's tracker, violations and alarms",
      () => {
        render(
          <MemoryRouter initialEntries={["/driver-insights?insightTab=devices&day=2026-12-16"]}>
            <DeviceSummaryView
              title="Driver Insights"
              tabs={null}
            />
          </MemoryRouter>,
        );
        expect(state.asked).toBe("2026-12-16");
        expect(screen.getByText("1 tracker issue needs attention")).toBeTruthy();
        expect(screen.getByText("No GPS fix")).toBeTruthy();
        expect(screen.getByText("Overspeeding · 9")).toBeTruthy();
        expect(screen.getByText("Power cut · 1")).toBeTruthy();
        expect(screen.getByText("Tracker 860000000000001")).toBeTruthy();
        expect(screen.getAllByText("1h 35m").length).toBeGreaterThan(0);
        expect(screen.getByText("No fix")).toBeTruthy();
      },
    );
    it(
      "marks an issue resolved and shows the tracker as it is now once Live Tracking has it back",
      () => {
        state.devices = [
          {
            vehicleId: "v1", heartbeat: "online", lastSeen: new Date().toISOString(), batteryLevel: 90,
          },
        ];
        state.states = {
          items: [
            {
              vehicle_id: "v1", gps_valid: true, external_power: true,
            },
          ],
        };
        render(
          <MemoryRouter initialEntries={["/driver-insights?insightTab=devices&day=2026-12-16"]}>
            <DeviceSummaryView
              title="Driver Insights"
              tabs={null}
            />
          </MemoryRouter>,
        );
        expect(screen.getByText("Resolved")).toBeTruthy();
        expect(screen.getByText("Tracker Issues (0)")).toBeTruthy();
        expect(screen.getByText("Fix")).toBeTruthy();
        expect(screen.getByText("90%")).toBeTruthy();
        state.devices = undefined;
        state.states = undefined;
      },
    );
  },
);
