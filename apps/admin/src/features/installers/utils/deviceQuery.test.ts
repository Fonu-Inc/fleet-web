import {
  describe, expect, it,
} from "vitest";
import {
  noReplyText, queryOutcome, replyWindowOpen,
} from "@/features/installers/utils/deviceQuery";

describe(
  "device query state",
  () => {
    it(
      "says how the query went out",
      () => {
        expect(queryOutcome({
          sent: true, queued: false, reason: null,
        })).toBe("Sent over data");
        expect(queryOutcome({
          sent: false, queued: true, reason: null,
        })).toBe("Queued until the tracker is online");
        expect(queryOutcome({
          sent: false, queued: false, reason: "No saved command for this purpose",
        })).toBe("No saved command for this purpose");
      },
    );

    it(
      "waits three minutes for a reply",
      () => {
        const sentAt = "2026-12-16T10:00:00Z";
        const start = new Date(sentAt).getTime();
        expect(replyWindowOpen(
          sentAt,
          start + 60_000,
        )).toBe(true);
        expect(noReplyText(
          sentAt,
          start + 60_000,
        )).toBe("No reply yet");
        expect(replyWindowOpen(
          sentAt,
          start + 180_000,
        )).toBe(false);
        expect(noReplyText(
          sentAt,
          start + 181_000,
        )).toBe("No reply after 3 minutes");
        expect(replyWindowOpen(
          null,
          start,
        )).toBe(false);
      },
    );
  },
);
