import type L from "leaflet";
import {
  describe, expect, it, vi,
} from "vitest";
import {
  createMarkerAnimator, GLIDE_MS, lerp, shortestRotation, shouldSnap, trackPosition, travelHeading,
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
          from: A, to: B, startMs: 0, durationMs: 30_000,
        };
        expect(trackPosition(
          track,
          15_000,
        ).lat).toBeCloseTo(6.505);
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
      "reaches a new fix within a second and never runs past it",
      () => {
        const track = {
          from: A, to: B, startMs: 0, durationMs: GLIDE_MS,
        };
        expect(trackPosition(
          track,
          GLIDE_MS,
        )).toEqual(B);
        expect(trackPosition(
          track,
          60_000,
        )).toEqual(B);
      },
    );

    it(
      "points along the road from the last fix, not a stale course",
      () => {
        // Kudirat Abiola Way runs roughly NNW; the tracker reported a westward course.
        const prev = {
          lat: 6.6000, lng: 3.3500,
        };
        const fix = {
          lat: 6.6006, lng: 3.3498, heading: 270, speedKph: 40, fixedAt: null,
        };
        const heading = travelHeading(
          prev,
          fix,
        )!;
        expect(heading).toBeGreaterThan(330);
        expect(heading).toBeLessThan(350);
        expect(distanceM(
          prev,
          fix,
        )).toBeGreaterThan(10);
      },
    );

    it(
      "derives a heading when the tracker sends none, and keeps the last one when parked",
      () => {
        expect(travelHeading(
          A,
          {
            lat: 6.501, lng: 3.3, heading: null, speedKph: 30, fixedAt: null,
          },
        )).toBeCloseTo(0);
        expect(travelHeading(
          A,
          {
            lat: 6.5, lng: 3.301, heading: null, speedKph: null, fixedAt: null,
          },
        )).toBeCloseTo(90);
        expect(travelHeading(
          null,
          {
            ...A, heading: 120, speedKph: 30, fixedAt: null,
          },
        )).toBe(120);
        expect(travelHeading(
          A,
          {
            lat: 6.50001, lng: 3.3, heading: 0, speedKph: 0, fixedAt: null,
          },
        )).toBeNull();
        expect(travelHeading(
          null,
          {
            ...A, heading: null, speedKph: 30, fixedAt: null,
          },
        )).toBeNull();
      },
    );

    it(
      "reports every drawn position so the trail can end under the marker",
      () => {
        const arrow = document.createElement("div");
        arrow.dataset.heading = "";
        const icon = document.createElement("div");
        icon.append(arrow);
        const marker = {
          setLatLng: vi.fn(), getElement: () => icon,
        } as unknown as L.Marker;
        const moved = vi.fn();
        const animator = createMarkerAnimator();
        animator.onMove(moved);
        animator.update(
          "v1",
          marker,
          {
            ...A, heading: null, speedKph: 40, fixedAt: "2026-12-17T10:00:00Z",
          },
          false,
          {
            lat: 6.5, lng: 3.299,
          },
        );
        expect(moved).toHaveBeenLastCalledWith(
          "v1",
          A,
        );
        expect(Number.parseFloat(arrow.style.transform.slice(7))).toBeCloseTo(
          90,
          2,
        );
        expect(animator.position("v1")).toEqual(A);
      },
    );
  },
);
