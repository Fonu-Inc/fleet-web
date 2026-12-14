import type { SystemAuditLogEntry } from "@truckmoov/api/auth";
import {
  describe, expect, it,
} from "vitest";
import { fromSystemAuditEntry } from "@/features/audit/utils/unifiedAudit";
import { auditEventHref } from "@/features/dashboard/utils/notifications";

describe(
  "unified audit log",
  () => {
    it(
      "maps a system audit-log row, keeping the server's classification",
      () => {
        const live: SystemAuditLogEntry = {
          id: "a1",
          occurredAt: "2026-11-20T10:00:00Z",
          actorId: "u1",
          actorName: null,
          actorEmail: null,
          actorRole: "SUPER_ADMIN",
          action: "system.kyc.document.rejected",
          resourceType: "tenant",
          resourceId: "t1",
          tenantId: null,
          tenantName: null,
          ipAddress: null,
          source: "auth",
          summary: null,
          reason: "Blurry ID",
          category: "kyc",
          severity: "medium",
          outcome: "success",
          location: null,
          device: "Chrome on Windows",
        };
        const mapped = fromSystemAuditEntry(live);
        expect(mapped).toMatchObject({
          actorName: "System",
          category: "kyc",
          outcome: "success",
          severity: "medium",
          tenantName: "Platform",
          source: "auth",
          device: "Chrome on Windows",
          action: "System kyc document rejected",
        });
        expect(mapped.location).toBeUndefined();
        expect(mapped.details.Reason).toBe("Blurry ID");
      },
    );

    it(
      "deep-links an audit entry",
      () => {
        expect(auditEventHref("entry-1")).toBe(
          "/audit-compliance?view=security&event=entry-1",
        );
      },
    );
  },
);
