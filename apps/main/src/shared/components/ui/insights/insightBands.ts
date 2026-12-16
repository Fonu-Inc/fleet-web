/**
 * The design's range dropdowns on the Vehicle / Driver Performance tables. Most are
 * "0–N" ceilings plus an "Over N" option; idle time and performance score are bands.
 * A value is `max:N` (0–N, inclusive), `over:N`, or `lo:hi` (hi exclusive, except at 100).
 */
export type BandOption = {
  value: string; label: string;
};

function ceilings(steps: number[], unit: string): BandOption[] {
  const suffix = unit ? ` ${unit}` : "";
  return [
    ...steps.map(n => ({
      value: `max:${n}`, label: `0–${n}${suffix}`,
    })),
    {
      value: `over:${steps[steps.length - 1]}`, label: `Over ${steps[steps.length - 1]}${suffix}`,
    },
  ];
}

const UP_TO_100 = [
  10,
  40,
  60,
  80,
  100,
];

export const DISTANCE_BANDS = ceilings(
  [
    10,
    40,
    60,
    80,
    100,
    250,
    500,
    1000,
  ],
  "km",
);
export const HOURS_BANDS = ceilings(
  UP_TO_100,
  "hours",
);
export const SPEED_BANDS = ceilings(
  UP_TO_100,
  "km/h",
);
export const COUNT_BANDS = ceilings(
  UP_TO_100,
  "",
);

export const IDLE_PCT_BANDS: BandOption[] = [
  [
    0,
    20,
  ],
  [
    20,
    50,
  ],
  [
    50,
    70,
  ],
  [
    70,
    100,
  ],
].map(([
  lo,
  hi,
]) => ({
  value: `${lo}:${hi}`, label: `${lo}%–${hi}%`,
}));

export const SCORE_BANDS: BandOption[] = [
  0,
  20,
  40,
  60,
  80,
].map(lo => ({
  value: `${lo}:${lo + 20}`, label: `${lo}–${lo + 20}`,
}));

/** Whether `value` falls in `band`. A missing value matches no band. */
export function inBand(value: number | null | undefined, band: string): boolean {
  if (value == null || Number.isNaN(value))
    return false;
  const [
    kind,
    rest,
  ] = band.split(":");
  if (kind === "over")
    return value > Number(rest);
  if (kind === "max")
    return value <= Number(rest);
  const lo = Number(kind);
  const hi = Number(rest);
  return value >= lo && (hi === 100 ? value <= hi : value < hi);
}
