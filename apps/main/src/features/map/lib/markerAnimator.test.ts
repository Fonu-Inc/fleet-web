import {
  describe, expect, it,
} from "vitest";
import {
  DEFAULT_INTERVAL_MS, fixInterval, GLIDE_MS, lerp, MAX_INTERVAL_MS, MIN_INTERVAL_MS, RECKON_MAX_M, reckonDistance, shortestRotation, shouldSnap,
  trackPosition,
} from "./markerAnimator";
import { distanceM } from "./playback";

const A = {
  lat: 6.5, lng: 3.3,
};
const B = {
  lat: 6.51, lng: 3.31,
};
const moving = {
  stationary: false, hidden: false, reducedMotion: false,
};

describe(
  "marker animator",
  () => {
    it(
      "interpolates linearly and clamps the fraction",
      () => {
        expect(lerp(
          A,
          B,
          0.5,
        ).lat).toBeCloseTo(6.505);
        expect(lerp(
          A,
          B,
          0.5,
        ).lng).toBeCloseTo(3.305);
        expect(lerp(
          A,
          B,
          2,
        )).toEqual(B);
        const track = {
          from: A, to: B, startMs: 0, durationMs: 30_000, heading: 45, speedKph: 40,
        };
        expect(trackPosition(
          track,
          15_000,
        ).lat).toBeCloseTo(6.505);
      },
    );

    it(
      "times the glide by the gap between fixes, clamped to 5-60 s",
      () => {
        expect(fixInterval(
          "2026-12-16T10:00:00Z",
          "2026-12-16T10:00:20Z",
        )).toBe(20_000);
        expect(fixInterval(
          "2026-12-16T10:00:00Z",
          "2026-12-16T10:00:01Z",
        )).toBe(MIN_INTERVAL_MS);
        expect(fixInterval(
          "2026-12-16T10:00:00Z",
          "2026-12-16T10:05:00Z",
        )).toBe(MAX_INTERVAL_MS);
        expect(fixInterval(
          null,
          "2026-12-16T10:00:00Z",
        )).toBe(DEFAULT_INTERVAL_MS);
      },
    );

    it(
      "caps dead reckoning at 300 m and one interval",
      () => {
        expect(reckonDistance(
          36,
          90,
          10_000,
          30_000,
        )).toBeCloseTo(100);
        expect(reckonDistance(
          36,
          90,
          60_000,
          30_000,
        )).toBeCloseTo(300);
        expect(reckonDistance(
          120,
          90,
          60_000,
          30_000,
        )).toBe(RECKON_MAX_M);
        expect(reckonDistance(
          4,
          90,
          10_000,
          30_000,
        )).toBe(0);
        expect(reckonDistance(
          40,
          null,
          10_000,
          30_000,
        )).toBe(0);
        const track = {
          from: A, to: B, startMs: 0, durationMs: 30_000, heading: 0, speedKph: 120,
        };
        expect(distanceM(
          B,
          trackPosition(
            track,
            600_000,
          ),
        )).toBeCloseTo(
          RECKON_MAX_M,
          -1,
        );
      },
    );

    it(
      "snaps moves over 2 km and stationary, hidden or reduced-motion updates",
      () => {
        expect(shouldSnap(
          A,
          B,
          moving,
        )).toBe(false);
        expect(shouldSnap(
          A,
          {
            lat: 6.53, lng: 3.3,
          },
          moving,
        )).toBe(true);
        expect(shouldSnap(
          null,
          B,
          moving,
        )).toBe(true);
        expect(shouldSnap(
          A,
          B,
          {
            ...moving, stationary: true,
          },
        )).toBe(true);
        expect(shouldSnap(
          A,
          B,
          {
            ...moving, hidden: true,
          },
        )).toBe(true);
        expect(shouldSnap(
          A,
          B,
          {
            ...moving, reducedMotion: true,
          },
        )).toBe(true);
      },
    );

    it(
      "turns the arrow the short way round",
      () => {
        expect(shortestRotation(
          350,
          10,
        )).toBe(370);
        expect(shortestRotation(
          10,
          350,
        )).toBe(-10);
        expect(shortestRotation(
          720,
          90,
        )).toBe(810);
      },
    );

    it(
      "reaches a new fix within a second and keeps moving with the car",
      () => {
        const track = {
          from: A, to: B, startMs: 0, durationMs: GLIDE_MS, intervalMs: 300_000, heading: 0, speedKph: 36,
        };
        expect(distanceM(
          B,
          trackPosition(
            track,
            GLIDE_MS,
          ),
        )).toBeCloseTo(
          10,
          0,
        );
        expect(trackPosition(
          track,
          5_000,
        ).lat).toBeGreaterThan(trackPosition(
          track,
          GLIDE_MS,
        ).lat);
      },
    );
  },
);
