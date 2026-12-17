import type { SystemDeviceQueryResult } from "@truckmoov/api/auth";

export const REPLY_WAIT_MS = 3 * 60 * 1000;

/** How the query left: over data, queued, or why neither. */
export function queryOutcome(result: Pick<SystemDeviceQueryResult, "sent" | "queued" | "reason">) {
  if (result.sent)
    return "Sent over data";
  if (result.queued)
    return "Queued until the tracker is online";
  return result.reason || "The query could not be sent";
}

/** Whether replies are still awaited, `now` ms after the query went out at `sentAt`. */
export function replyWindowOpen(sentAt: string | null, now: number) {
  return !!sentAt && now - new Date(sentAt).getTime() < REPLY_WAIT_MS;
}

/** What to show while no reply has arrived. */
export function noReplyText(sentAt: string | null, now: number) {
  return replyWindowOpen(
    sentAt,
    now,
  ) ? "No reply yet" : "No reply after 3 minutes";
}
