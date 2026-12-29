import type { JobHistoryEntryInput } from "./jobHistory";
import { describe, expect, it } from "vitest";
import { jobHistoryWords } from "./jobHistory";

const entry = (over: Partial<JobHistoryEntryInput>): JobHistoryEntryInput => ({
  step: "booked", installer: null, actor: null, reason: null, attentionReason: null, skipped: [], ...over,
});
const tunde = { id: "i1", name: "Tunde" };

describe("jobHistoryWords", () => {
  it.each([
    ["booked", {}, "Customer booked the installation", null],
    ["asked", { installer: tunde }, "Tunde was asked to take the job", null],
    ["accepted", { installer: tunde }, "Tunde said yes", null],
    ["declined", { installer: tunde, reason: "Too far" }, "Tunde said no", "\"Too far\""],
    ["picked", { installer: tunde, actor: { id: "p", name: "Ada" } }, "Ada chose Tunde", null],
    ["set_out", { installer: tunde }, "Tunde set out", null],
    ["started", { installer: tunde }, "Tunde started the installation", null],
    ["problem_reported", { installer: tunde, reason: "No ignition wire" }, "Tunde reported a problem", "\"No ignition wire\""],
    ["resumed", {}, "Work on the installation started again", null],
    ["overdue", {}, "The booked time passed before the installation was finished", null],
    ["rescheduled", {}, "The installation was moved to another time", null],
    ["returned", {}, "The job went back to be offered again", null],
    ["completed", {}, "Installation completed", null],
    ["cancelled", { reason: "Customer cancelled" }, "Installation cancelled", "Customer cancelled"],
  ] as const)("%s", (step, over, title, detail) => {
    expect(jobHistoryWords(entry({ step, ...over }))).toEqual({ title, detail });
  });

  it("says why no one was left and who was passed over", () => {
    expect(jobHistoryWords(entry({
      step: "no_one_left",
      attentionReason: "no_free_installer",
      skipped: [
        { installerId: "a", name: "Chidi", why: "busy" },
        { installerId: "b", name: "Bola", why: "busy" },
        { installerId: "c", name: "Tunde", why: "declined" },
      ],
    }))).toEqual({
      title: "No one left to ask",
      detail: "Every installer in the area was busy, fully booked or said no. Chidi and Bola are busy then · Tunde said no",
    });
  });

  it("says FleetPro support for staff steps, never a name", () => {
    expect(jobHistoryWords(entry({ step: "picked", installer: { id: "m", name: "Musa" }, actorType: "platform" })).title).toBe("FleetPro support chose Musa");
    expect(jobHistoryWords(entry({ step: "resumed", actorType: "platform" })).title).toBe("FleetPro support let work on the installation start again");
    expect(jobHistoryWords(entry({ step: "rescheduled", actorType: "platform" })).title).toBe("FleetPro support moved the installation to another time");
    expect(jobHistoryWords(entry({ step: "cancelled", actorType: "platform", reason: "Duplicate" }))).toEqual({ title: "FleetPro support cancelled the installation", detail: "Duplicate" });
  });

  it("falls back when an older row has no installer name", () => {
    expect(jobHistoryWords(entry({ step: "declined", installer: { id: "x", name: null }, reason: "Far" })).title).toBe("The installer said no");
  });

  it("names nobody when no actor is recorded on a hand pick", () => {
    expect(jobHistoryWords(entry({ step: "picked", installer: tunde })).title).toBe("Tunde was chosen by hand");
  });
});
