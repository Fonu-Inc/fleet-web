import type {
  OnboardingApplication,
  OnboardingVehicleCheck,
  OnboardingVehicleDocumentType,
  OnboardingVehiclePapers,
} from "@truckmoov/api/auth";

export type VehiclePaper = {
  type: OnboardingVehicleDocumentType;
  label: string;
  hint: string;
};

/** The three papers every vehicle needs, in the order the applicant files them. */
export const VEHICLE_PAPERS: VehiclePaper[] = [
  {
    type: "proof_of_ownership",
    label: "Proof of Ownership",
    hint: "Certificate of ownership. We check the plate and chassis with the vehicle registry.",
  },
  {
    type: "vehicle_license",
    label: "Vehicle Licence",
    hint: "This year's licence. It must show this plate and be in date.",
  },
  {
    type: "roadworthiness_certificate",
    label: "Roadworthiness Certificate",
    hint: "From the Vehicle Inspection Office. It must show this plate and be in date.",
  },
];

export type VehiclePaperFiles = Partial<Record<OnboardingVehicleDocumentType, File>>;

/** The add-vehicle error field for each paper. */
export const PAPER_ERROR_FIELD: Record<string, OnboardingVehicleDocumentType> = {
  vehicleLicense: "vehicle_license",
  proofOfOwnership: "proof_of_ownership",
  roadworthiness: "roadworthiness_certificate",
  vehicle_license: "vehicle_license",
  proof_of_ownership: "proof_of_ownership",
  roadworthiness_certificate: "roadworthiness_certificate",
};

export function paperLabel(type: OnboardingVehicleDocumentType) {
  return VEHICLE_PAPERS.find(paper => paper.type === type)?.label ?? "Vehicle Paper";
}

export function hasAllPapers(files: VehiclePaperFiles): files is OnboardingVehiclePapers {
  return VEHICLE_PAPERS.every(paper => files[paper.type]);
}

export function missingPaperErrors(files: VehiclePaperFiles): VehiclePaperErrors {
  return Object.fromEntries(VEHICLE_PAPERS
    .filter(paper => !files[paper.type])
    .map(paper => [
      paper.type,
      `Upload the ${paper.label.toLowerCase()} to add this vehicle.`,
    ]));
}

export type VehiclePaperErrors = Partial<Record<OnboardingVehicleDocumentType, string>>;

export type PaperStatus = "verified" | "review" | "failed" | "checking";

/** How the check left one filed paper; null when none is on file. */
export function paperStatus(
  application: OnboardingApplication,
  vehicleId: string,
  type: OnboardingVehicleDocumentType,
): PaperStatus | null {
  const document = application.documents.find(document => document.vehicleId === vehicleId && document.documentType === type);
  if (!document)
    return null;
  if (document.status === "rejected")
    return "failed";
  if (document.status === "approved")
    return "verified";
  return document.rejectionReason ? "review" : "checking";
}

export const PAPER_STATUS_LABEL: Record<PaperStatus, string> = {
  verified: "Verified",
  review: "In review",
  failed: "Failed",
  checking: "Checking",
};

export type VehiclePapersState = {
  state: "failed" | "missing" | "review" | null;
  badge?: string;
};

/** A vehicle's papers as a whole: any refused or missing paper blocks the step. */
export function vehiclePapersState(application: OnboardingApplication, vehicleId: string): VehiclePapersState {
  const statuses = VEHICLE_PAPERS.map(paper => ({
    paper,
    status: paperStatus(
      application,
      vehicleId,
      paper.type,
    ),
  }));
  const failed = statuses.find(entry => entry.status === "failed");
  if (failed) {
    return {
      state: "failed",
      badge: `${failed.paper.label} failed`,
    };
  }
  const missing = statuses.filter(entry => !entry.status).length;
  if (missing) {
    return {
      state: "missing",
      badge: `${missing} ${missing === 1 ? "paper" : "papers"} missing`,
    };
  }
  if (statuses.some(entry => entry.status === "review")) {
    return {
      state: "review",
      badge: "Papers in review",
    };
  }
  return { state: null };
}

const OUTCOME_RANK = {
  failed: 0,
  review: 1,
  passed: 2,
};

/** The check the applicant should see first: a refusal, then a review, then a pass. */
export function leadingCheck(checks: OnboardingVehicleCheck[] | undefined, fallback?: OnboardingVehicleCheck) {
  if (!checks?.length)
    return fallback;
  return [...checks].sort((a, b) => OUTCOME_RANK[a.outcome] - OUTCOME_RANK[b.outcome])[0];
}

/** A vehicle added in the app: its paper's standing in the same badges the apply flow uses. */
export function fleetPaperStatus(status: "passed" | "verified" | "review" | "failed" | "missing" | null | undefined): PaperStatus | null {
  if (status === "passed" || status === "verified")
    return "verified";
  if (status === "review" || status === "failed")
    return status;
  return null;
}
