import { formatDay } from "./billingHelpers";

/** The design's renewal window: renewal opens seven days before the plan expires. */
export const RENEWAL_WINDOW_DAYS = 7;

export type Notice = {
  tone: "info" | "warning" | "danger"; title: string; description: string;
};

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

/** The design's renewal notice (its `pvr`): only inside the renewal window or after expiry. */
export function renewalNotice({
  daysLeft, periodEnd, autoRenewOn, graceEndsOn,
}: {
  daysLeft: number; periodEnd: string; autoRenewOn: boolean; graceEndsOn: string | null;
}): Notice | null {
  if (daysLeft > RENEWAL_WINDOW_DAYS)
    return null;
  if (daysLeft >= 0) {
    const when = daysLeft === 0 ? "today" : `in ${plural(
      daysLeft,
      "day",
    )}`;
    return autoRenewOn
      ? {
          tone: "info",
          title: `Your subscription plan renews automatically ${when}`,
          description: `Auto-renewal is on. Your wallet will be charged on ${formatDay(periodEnd)} if its balance covers the renewal.`,
        }
      : {
          tone: "warning",
          title: daysLeft === 0 ? "Your subscription plan is expiring today" : `Your subscription plan is expiring ${when}`,
          description: `Renew before ${formatDay(periodEnd)} to keep your devices connected.`,
        };
  }
  const graceLeft = graceEndsOn ? Math.ceil((Date.parse(graceEndsOn) - Date.now()) / 86_400_000) : 0;
  return graceEndsOn && graceLeft > 0
    ? {
        tone: "danger",
        title: `Your subscription plan expired ${plural(
          -daysLeft,
          "day",
        )} ago`,
        description: `You have ${plural(
          graceLeft,
          "day",
        )} left in your grace period. Renew by ${formatDay(graceEndsOn)} to keep your devices connected.`,
      }
    : {
        tone: "danger",
        title: "Your subscription plan has expired",
        description: graceEndsOn
          ? `Your grace period ended on ${formatDay(graceEndsOn)}. Renew to reconnect your devices.`
          : "Renew to reconnect your devices.",
      };
}
