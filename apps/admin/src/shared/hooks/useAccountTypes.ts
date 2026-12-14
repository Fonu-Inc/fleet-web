import { useQuery } from "@tanstack/react-query";
import { getPublicFeaturesQueryOptions } from "@truckmoov/api/auth";
import { useCallback } from "react";

/**
 * Account types switched off by their root feature flag. Admins get every key from
 * /auth/features, so root state comes from the public endpoint.
 */
export function useAccountTypes() {
  const roots = useQuery(getPublicFeaturesQueryOptions()).data?.data;

  /** Accepts any spelling the admin uses: ENTERPRISE, owner_operator, "Owner Operator", ... */
  const isOn = useCallback(
    (type: string | null | undefined) => {
      const key = type?.toLowerCase().replace(
        /[\s-]+/g,
        "_",
      );
      if (key !== "enterprise" && key !== "owner_operator")
        return true;
      // Fails closed: both types stay hidden until the root state is known.
      return roots?.[key] === true;
    },
    [roots],
  );

  /** Options minus switched-off types; `keep` stays so a select never loses its current value. */
  const visible = useCallback(
    <T extends { value: string }>(options: readonly T[], keep?: string): T[] =>
      options.filter(o => o.value === keep || isOn(o.value)),
    [isOn],
  );

  /** Filter fields with switched-off types dropped from every option list. */
  const withoutHiddenTypes = useCallback(
    <F extends object>(fields: F[]): F[] =>
      fields.map(f => ("options" in f && Array.isArray(f.options) ? {
        ...f, options: visible(f.options as { value: string }[]),
      } : f)),
    [visible],
  );

  return {
    isOn, visible, withoutHiddenTypes,
  };
}
