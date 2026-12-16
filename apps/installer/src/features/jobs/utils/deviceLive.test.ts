import {
  describe, expect, it,
} from "vitest";
import {
  connectionText, intervalText, simNetwork,
} from "@/features/jobs/utils/deviceLive";

describe(
  "device live view",
  () => {
    it(
      "describes the connection without port numbers",
      () => {
        expect(connectionText({
          connected: false, onPermanentPort: null,
        })).toBe("Not connected yet");
        expect(connectionText({
          connected: true, onPermanentPort: false,
        })).toBe("Connected to TruckMoov (setting up)");
        expect(connectionText({
          connected: true, onPermanentPort: null,
        })).toBe("Connected to TruckMoov");
      },
    );

    it(
      "puts a carrier block before the network",
      () => {
        expect(simNetwork({
          carrier: "other", carrierBlocked: true,
        })).toBe("Blocked");
        expect(simNetwork({
          carrier: "mtn", carrierBlocked: false,
        })).toBe("MTN");
        expect(simNetwork({
          carrier: null, carrierBlocked: false,
        })).toBe("Not known yet");
      },
    );

    it(
      "compares the observed interval with the expected ones",
      () => {
        const expectedIntervalSeconds = {
          moving: 30, parked: 300,
        };
        expect(intervalText({
          observedIntervalSeconds: 105, expectedIntervalSeconds,
        })).toBe("Every 105s (expected 30s moving, 5 min parked)");
        expect(intervalText({
          observedIntervalSeconds: null, expectedIntervalSeconds,
        })).toBe("Not measured yet (expected 30s moving, 5 min parked)");
      },
    );
  },
);
