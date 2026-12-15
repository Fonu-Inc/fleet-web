import type { OnboardingApplication, OnboardingVehicleCheck, OnboardingVehicleDocumentType } from "@truckmoov/api/auth";
import { describe, expect, it } from "vitest";
import { hasAllPapers, leadingCheck, missingPaperErrors, PAPER_ERROR_FIELD, paperStatus, vehiclePapersState } from "./vehiclePapers";

type Doc = { type: OnboardingVehicleDocumentType, status: "pending" | "approved" | "rejected", note?: string };

function application(docs: Doc[]) {
  return {
    documents: docs.map(doc => ({
      vehicleId: "v1",
      documentType: doc.type,
      status: doc.status,
      rejectionReason: doc.note ?? null,
    })),
  } as unknown as OnboardingApplication;
}

const file = new File(["x"], "paper.pdf");
const all: Doc[] = [
  { type: "proof_of_ownership", status: "approved" },
  { type: "vehicle_license", status: "approved" },
  { type: "roadworthiness_certificate", status: "approved" },
];

function check(outcome: OnboardingVehicleCheck["outcome"], documentType: OnboardingVehicleDocumentType) {
  return { vehicleId: "v1", documentType, outcome, reason: null, message: "", mismatchedFields: [], steps: { read: "passed", details: "passed", registry: "not_run" } } as OnboardingVehicleCheck;
}

describe("vehicle papers", () => {
  it("needs all three files before a vehicle can be added", () => {
    expect(hasAllPapers({ vehicle_license: file, proof_of_ownership: file })).toBe(false);
    expect(hasAllPapers({ vehicle_license: file, proof_of_ownership: file, roadworthiness_certificate: file })).toBe(true);
    expect(Object.keys(missingPaperErrors({ vehicle_license: file }))).toEqual(["proof_of_ownership", "roadworthiness_certificate"]);
  });

  it("maps every server error field to its paper", () => {
    expect(PAPER_ERROR_FIELD.vehicleLicense).toBe("vehicle_license");
    expect(PAPER_ERROR_FIELD.proofOfOwnership).toBe("proof_of_ownership");
    expect(PAPER_ERROR_FIELD.roadworthiness).toBe("roadworthiness_certificate");
    expect(PAPER_ERROR_FIELD.registrationNumber).toBeUndefined();
  });

  it("reads each filed paper's check", () => {
    const app = application([
      { type: "proof_of_ownership", status: "approved" },
      { type: "vehicle_license", status: "pending", note: "Registry unavailable" },
      { type: "roadworthiness_certificate", status: "pending" },
    ]);
    expect(paperStatus(app, "v1", "proof_of_ownership")).toBe("verified");
    expect(paperStatus(app, "v1", "vehicle_license")).toBe("review");
    expect(paperStatus(app, "v1", "roadworthiness_certificate")).toBe("checking");
    expect(paperStatus(app, "v2", "vehicle_license")).toBeNull();
  });

  it("blocks a vehicle with a refused or missing paper", () => {
    expect(vehiclePapersState(application(all), "v1")).toEqual({ state: null });
    expect(vehiclePapersState(application([...all.slice(0, 2), { type: "roadworthiness_certificate", status: "rejected" }]), "v1"))
      .toEqual({ state: "failed", badge: "Roadworthiness Certificate failed" });
    expect(vehiclePapersState(application(all.slice(1)), "v1")).toEqual({ state: "missing", badge: "1 paper missing" });
    expect(vehiclePapersState(application([]), "v1")).toEqual({ state: "missing", badge: "3 papers missing" });
    expect(vehiclePapersState(application([...all.slice(0, 2), { type: "roadworthiness_certificate", status: "pending", note: "Expiry unreadable" }]), "v1"))
      .toEqual({ state: "review", badge: "Papers in review" });
  });

  it("puts a refusal ahead of a review and a pass", () => {
    const checks = [check("passed", "vehicle_license"), check("review", "proof_of_ownership"), check("failed", "roadworthiness_certificate")];
    expect(leadingCheck(checks)?.documentType).toBe("roadworthiness_certificate");
    expect(leadingCheck(checks.slice(0, 2))?.outcome).toBe("review");
    expect(leadingCheck(undefined, checks[0])).toBe(checks[0]);
  });
});
