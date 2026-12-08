import {
  describe, expect, it,
} from "vitest";
import { getApprovedStage } from "./deviceSetupConfig";

describe(
  "getApprovedStage",
  () => {
    it(
      "names the stage of an approved request",
      () => {
        expect(getApprovedStage("awaiting_payment")).toBe("Awaiting Payment");
        expect(getApprovedStage("installation_in_progress")).toBe("Installation In Progress");
      },
    );

    it(
      "adds nothing when the badge already says it all",
      () => {
        expect(getApprovedStage("approved")).toBeNull();
        expect(getApprovedStage("under_review")).toBeNull();
        expect(getApprovedStage("rejected")).toBeNull();
      },
    );
  },
);
