import type {
  DriverScoreBand, DriverTripBand,
} from "@truckmoov/api/fleet";

type BandStyle = {
  label: string; className: string; textClass: string;
};

export const SCORE_BANDS: Record<DriverScoreBand, BandStyle> = {
  excellent: {
    label: "Excellent", className: "bg-success/15 text-success border-success/30", textClass: "text-success",
  },
  strong: {
    label: "Strong", className: "bg-primary/15 text-primary border-primary/30", textClass: "text-primary",
  },
  fair: {
    label: "Fair", className: "bg-warning/15 text-warning border-warning/30", textClass: "text-warning",
  },
  poor: {
    label: "Needs review", className: "bg-destructive/15 text-destructive border-destructive/30", textClass: "text-destructive",
  },
  unscored: {
    label: "Unscored", className: "bg-muted text-muted-foreground border-border", textClass: "text-muted-foreground",
  },
};

export const SCORE_BAND_OPTIONS: Array<{
  value: DriverScoreBand; label: string;
}> = [
  {
    value: "excellent", label: "Excellent (90% and above)",
  },
  {
    value: "strong", label: "Strong (75% – 89%)",
  },
  {
    value: "fair", label: "Fair (60% – 74%)",
  },
  {
    value: "poor", label: "Needs review (below 60%)",
  },
  {
    value: "unscored", label: "Unscored",
  },
];

export const TRIP_BAND_OPTIONS: Array<{
  value: DriverTripBand; label: string;
}> = [
  {
    value: "0", label: "No completed trips",
  },
  {
    value: "1-50", label: "1 – 50 trips",
  },
  {
    value: "51-200", label: "51 – 200 trips",
  },
  {
    value: "201-500", label: "201 – 500 trips",
  },
  {
    value: "500+", label: "More than 500 trips",
  },
];

// Same cut-offs as the fleet service's scoreBandFor, for a bare score; roster
// rows already carry the server's scoreBand.
export function scoreBandFor(score: number | null | undefined): DriverScoreBand {
  if (score === null || score === undefined)
    return "unscored";
  if (score >= 90)
    return "excellent";
  if (score >= 75)
    return "strong";
  if (score >= 60)
    return "fair";
  return "poor";
}

export function getScoreBand(score: number | null | undefined): BandStyle {
  return SCORE_BANDS[scoreBandFor(score)];
}
