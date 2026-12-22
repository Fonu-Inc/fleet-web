import type {
  PlatformCostKind,
  PlatformUsageEvent,
  PlatformUsageFilters,
  PlatformUsageGroupBy,
  PlatformUsagePaidFrom,
} from "@truckmoov/api/auth/platform-usage";

const TIME_ZONE = "Africa/Lagos";

export const NONE = "-";

/** Unit costs can be fractions of a kobo, so they keep more decimals. */
export const UNIT_COST_DIGITS = 6;

export const KNOWN_PROVIDERS = [
  "dotgo",
  "meta",
  "smtp",
  "s3",
  "contabo",
];

export const KNOWN_REASONS = [
  "otp",
  "device_setup",
  "alert",
  "driver_message",
  "driver_invite",
  "kyc_check",
  "upload",
  "monthly_snapshot",
];

export const KNOWN_OUTCOMES = [
  "accepted",
  "delivered",
  "failed",
];

export const KNOWN_UNITS = [
  "sms_segment",
  "message",
  "check",
  "email",
  "bytes",
  "bytes_stored",
  "positions",
  "ip_month",
];

export const KIND_LABEL: Record<PlatformCostKind, string> = {
  sms: "SMS",
  kyc: "KYC",
  whatsapp: "WhatsApp",
  email: "Email",
  storage: "Storage",
  servers: "Servers",
  ingest_ip: "Ingest IP",
};

export const PAID_FROM_LABEL: Record<PlatformUsagePaidFrom, string> = {
  subscription: "Subscription",
  m2m_licence: "M2M licence",
  tenant_wallet: "Tenant wallet",
  fonu: "Fonu",
};

export const GROUP_BY_LABEL: Record<PlatformUsageGroupBy, string> = {
  kind: "Kind",
  provider: "Provider",
  tenantId: "Tenant",
  licencePeriodId: "Licence period",
  actorType: "Actor type",
  actorId: "Who",
  reasonCode: "Reason",
  paidFrom: "Paid from",
  outcome: "Outcome",
  unitName: "Unit",
};

export function kindLabel(kind: string) {
  return KIND_LABEL[kind as PlatformCostKind] ?? humanize(kind);
}

export function paidFromLabel(paidFrom: string) {
  return PAID_FROM_LABEL[paidFrom as PlatformUsagePaidFrom] ?? humanize(paidFrom);
}

export function humanize(value: string | null | undefined) {
  if (!value)
    return NONE;
  const text = value.replace(
    /_/g,
    " ",
  );
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function who(event: PlatformUsageEvent) {
  const name = event.actorName ?? event.actorId;
  return name ? `${humanize(event.actorType)} · ${name}` : humanize(event.actorType);
}

export function formatKobo(kobo: number | null | undefined, maxFractionDigits = 2) {
  if (kobo == null)
    return NONE;
  return `₦${(kobo / 100).toLocaleString(
    "en-NG",
    {
      minimumFractionDigits: 2,
      maximumFractionDigits: Math.max(
        2,
        maxFractionDigits,
      ),
    },
  )}`;
}

export function formatUnits(units: number | null | undefined, unitName?: string | null) {
  if (units == null)
    return NONE;
  const n = units.toLocaleString("en-NG");
  return unitName
    ? `${n} ${unitName.replace(
      /_/g,
      " ",
    )}`
    : n;
}

export function formatDateTime(iso: string | null | undefined) {
  if (!iso)
    return NONE;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime()))
    return NONE;
  return date.toLocaleString(
    "en-NG",
    {
      timeZone: TIME_ZONE,
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    },
  );
}

/** A YYYY-MM-DD Lagos day, read at Lagos midnight so no timezone shifts it. */
export function formatDay(day: string, options: Intl.DateTimeFormatOptions) {
  const date = new Date(`${day}T00:00:00+01:00`);
  if (Number.isNaN(date.getTime()))
    return day;
  return date.toLocaleDateString(
    "en-NG",
    {
      timeZone: TIME_ZONE,
      ...options,
    },
  );
}

/** "2026-12" → "Dec 2026". */
export function formatMonth(month: string) {
  return formatDay(
    `${month}-01`,
    {
      month: "short",
      year: "numeric",
    },
  );
}

export function lagosToday() {
  return new Intl.DateTimeFormat(
    "en-CA",
    { timeZone: TIME_ZONE },
  ).format(new Date());
}

export function lagosMonth() {
  return lagosToday().slice(
    0,
    7,
  );
}

export function defaultFilters(): PlatformUsageFilters {
  const today = lagosToday();
  return {
    from: `${today.slice(
      0,
      7,
    )}-01`,
    to: today,
  };
}

/** Drops blank values so they never reach the query string or the cache key. */
export function cleanFilters<T extends object>(filters: T): T {
  return Object.fromEntries(Object.entries(filters).filter(([
    ,
    v,
  ]) => v !== undefined && v !== null && v !== "")) as T;
}
