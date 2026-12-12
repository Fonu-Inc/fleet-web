import type {
  AdminKycSubmission, OwnerOperatorIdCheckAttempt,
} from "@truckmoov/api/auth/device-partner";
import {
  describe, expect, it,
} from "vitest";
import { toSubmission } from "@/features/kyc/utils/kycSubmissions";

function attempt(id: string, createdAt: string): OwnerOperatorIdCheckAttempt {
  return {
    id,
    documentId: "doc-1",
    outcome: "failed",
    reason: "name_mismatch",
    reasonLabel: "Name on the ID card does not match the application",
    summary: "mismatch",
    identificationType: "voters_card",
    identificationNumber: "******0172",
    applicantName: "Jane Ada Doe",
    cardName: "Jane Doe",
    registryName: null,
    provider: null,
    steps: [],
    hasFile: true,
    verifiedBy: null,
    verifiedAt: null,
    createdAt,
  };
}

const ownerOperatorRow: AdminKycSubmission = {
  subjectType: "owner_operator",
  subjectId: "app-1",
  name: "Jane Ada Doe",
  email: "jane@example.com",
  phone: "+2348000000000",
  partner: null,
  status: "rejected",
  failed: true,
  submittedAt: "2026-12-02T10:00:00.000Z",
  decidedAt: "2026-12-02T10:00:00.000Z",
  decidedBy: { kind: "system" },
  decisionReason: "mismatch",
  checks: [],
  ownerOperator: {
    ...attempt(
      "chk-2",
      "2026-12-02T10:00:00.000Z",
    ),
    applicationId: "app-1",
    applicationReference: "APP-2026-AAAA",
    applicantType: "owner_operator",
    vehicles: [],
    latestCheckId: "chk-2",
    attemptCount: 2,
    attempts: [
      attempt(
        "chk-2",
        "2026-12-02T10:00:00.000Z",
      ),
      attempt(
        "chk-1",
        "2026-12-01T10:00:00.000Z",
      ),
    ],
  },
};

describe(
  "review list rows",
  () => {
    it(
      "maps an owner-operator row to the owner-operator type, with the application as its company line",
      () => {
        const row = toSubmission(ownerOperatorRow);

        expect(row).toMatchObject({
          key: "Owner Operator:app-1",
          type: "Owner Operator",
          company: "APP-2026-AAAA",
          name: "Jane Ada Doe",
        });
        expect(row.ownerOperator?.attempts.map(a => a.id)).toEqual([
          "chk-2",
          "chk-1",
        ]);
      },
    );

    it(
      "still treats a row carrying ID card checks as an owner operator when the subject type is unknown",
      () => {
        const row = toSubmission({
          ...ownerOperatorRow,
          subjectType: "something_else" as AdminKycSubmission["subjectType"],
        });

        expect(row.type).toBe("Owner Operator");
      },
    );
  },
);
