import {
  useMutation, useQuery,
} from "@tanstack/react-query";
import {
  getLicencePurchase, payLicencePurchase,
} from "@truckmoov/api/auth";
import { queryClient } from "@truckmoov/api/lib/query-client";

const LICENCE_PURCHASE_KEY = [
  "billing",
  "licencePurchase",
];

export function useLicencePurchase(enabled = true) {
  return useQuery({
    queryKey: LICENCE_PURCHASE_KEY,
    queryFn: getLicencePurchase,
    enabled,
  });
}

export function usePayLicence() {
  return useMutation({
    mutationFn: payLicencePurchase,
    onSuccess: () => queryClient.invalidateQueries(),
  });
}
