/**
 * The one customer subscription, Fleet Management Subscription, billed monthly or annually
 * with the same inclusions (the design app's `Wu`, `dmt`, `qse`, `r_`, `eW`).
 *
 * ponytail: the onboarding API still lists two plans (`m2m_standard`, `m2m_advance`) with
 * year-one and renewal prices, and has no billing-cycle field or monthly price. Until it
 * serves one plan with monthly and annual prices, the prices below are the design's figures
 * and applications are sent with `SUBSCRIPTION_PLAN_CODE`.
 */

export type BillingCycle = "monthly" | "annual";

export const BILLING_CYCLES: Array<{
  value: BillingCycle;
  label: string;
}> = [
  {
    value: "monthly",
    label: "Monthly",
  },
  {
    value: "annual",
    label: "Annual",
  },
];

/** The server plan code every application is sent with (see the note above). */
export const SUBSCRIPTION_PLAN_CODE = "m2m_standard";

export const FLEET_SUBSCRIPTION = {
  name: "Fleet Management Subscription",
  description: "Everything you need to track, secure and manage your vehicle.",
  /** How many inclusions show before "View more". */
  keyFeatureCount: 5,
  features: [
    "GPS tracking device",
    "MTN SIM and data connectivity",
    "Platform licence",
    "Mobile app and web portal access",
    "Real-time vehicle tracking",
    "Trip history and route playback",
    "Geofencing and location alerts",
    "Vehicle security and theft alerts",
    "Driving behaviour monitoring",
    "Vehicle maintenance reminders",
    "Vehicle usage reports and analytics",
    "Customer support",
  ],
} as const;

/** What one subscription covers, on the Billing card. */
export const SUBSCRIPTION_COVERS = [
  "Tracking device",
  "Platform licence",
  "SIM",
  "Data connectivity",
] as const;

/** Per device. */
export const SUBSCRIPTION_PRICE_NGN: Record<BillingCycle, number> = {
  monthly: 77000,
  annual: 128000,
};

/** "₦77,000 per month" / "₦128,000 per year". */
export function subscriptionAmountLabel(cycle: BillingCycle) {
  return `₦${SUBSCRIPTION_PRICE_NGN[cycle].toLocaleString("en-NG")} per ${cycle === "annual" ? "year" : "month"}`;
}

/** "Fleet Management Subscription, billed monthly". */
export function subscriptionSummary(cycle: BillingCycle) {
  return `${FLEET_SUBSCRIPTION.name}, ${cycle === "annual" ? "billed annually" : "billed monthly"}`;
}

/** A plan that runs a month or less is monthly; anything longer is annual. */
export function cycleOfValidity(validityDays: number | null | undefined): BillingCycle {
  return (validityDays ?? 365) <= 31 ? "monthly" : "annual";
}

/**
 * Old plan names ("M2M Standard License", "Advance M2M License", tier names) on saved
 * invoices and licences all read as the one subscription now; other line names pass through.
 */
export function subscriptionPlanName(name: string) {
  return /advanc|professional|enterprise|premium|standard|starter|basic|m2m|fleet.*subscription/i.test(name)
    ? FLEET_SUBSCRIPTION.name
    : name;
}
