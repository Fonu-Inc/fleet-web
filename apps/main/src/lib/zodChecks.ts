import type * as z from "zod";

/** Zod 4 skips whole-form checks once any field fails; this keeps zod 3's rule of skipping only on a wrong type. */
export const EVEN_WITH_FIELD_ERRORS = { when: (payload: z.core.ParsePayload) => payload.issues.every(issue => issue.code !== "invalid_type") };
