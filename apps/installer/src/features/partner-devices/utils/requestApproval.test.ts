import {
  describe, expect, it,
} from "vitest";
import {
  assignRestSummary, planAssignRest,
} from "./requestApproval";

describe(
  "assign the rest",
  () => {
    it(
      "assigns all 50 when nothing is ticked",
      () => {
        const plan = planAssignRest({
          needed: 50, available: 60, picked: 0, waitForRemainder: false,
        });
        expect(plan).toMatchObject({
          show: true, enabled: true, label: "Assign all 50 for me", byPartner: 0, bySystem: 50,
        });
        expect(assignRestSummary(plan)).toBe("0 chosen by you, 50 by the system.");
      },
    );

    it(
      "keeps 10 ticked units and assigns the other 40",
      () => {
        const plan = planAssignRest({
          needed: 50, available: 60, picked: 10, waitForRemainder: false,
        });
        expect(plan).toMatchObject({
          label: "Assign the rest for me", enabled: true, bySystem: 40,
        });
        expect(assignRestSummary(plan)).toBe("10 chosen by you, 40 by the system.");
      },
    );

    it(
      "hides the button once every requested unit is ticked",
      () => {
        expect(planAssignRest({
          needed: 50, available: 60, picked: 50, waitForRemainder: false,
        }).show).toBe(false);
      },
    );

    it(
      "says how many go now when the customer agreed to wait",
      () => {
        const plan = planAssignRest({
          needed: 50, available: 30, picked: 10, waitForRemainder: true,
        });
        expect(plan).toMatchObject({
          enabled: true, bySystem: 20, waitingFor: 20, moreNeeded: 0,
        });
        expect(assignRestSummary(plan)).toBe("10 chosen by you, 20 by the system. 30 units go now; the customer waits for the other 20.");
      },
    );

    it(
      "turns the button off and counts what is missing when the customer won't wait",
      () => {
        expect(planAssignRest({
          needed: 50, available: 30, picked: 0, waitForRemainder: false,
        })).toMatchObject({
          show: true, enabled: false, moreNeeded: 20,
        });
      },
    );

    it(
      "turns the button off with no stock at all, even if the customer would wait",
      () => {
        expect(planAssignRest({
          needed: 5, available: 0, picked: 0, waitForRemainder: true,
        }).enabled).toBe(false);
      },
    );
  },
);
