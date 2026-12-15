import { useMutation, useQuery } from "@tanstack/react-query";
import { axiosInstance } from "../lib/axios-instance";
import { queryClient } from "../lib/query-client";
import type { OnboardingVehicleCheck, OnboardingVehicleDocumentType } from "./types";

export type VehiclePaperStatus = "passed" | "verified" | "review" | "failed" | "missing";

export type VehiclePapers = {
  vehicleId: string;
  /** Added in the app, so device requests wait until every paper clears. */
  required: boolean;
  cleared: boolean;
  papers: {
    documentType: OnboardingVehicleDocumentType;
    status: VehiclePaperStatus;
    message: string | null;
    fileName: string | null;
    checkedAt: string | null;
  }[];
};

export type UploadVehiclePaperResult = { check: OnboardingVehicleCheck; papers: VehiclePapers | undefined };

type Res<T> = { status: boolean; message: string; data: T };

const BASE = "/auth/vehicle-papers";

export const VEHICLE_PAPERS_QUERY_KEY = (vehicleId: string) => ["auth", "vehicle-papers", vehicleId];

export async function getVehiclePapers(vehicleId: string) {
  const { data } = await axiosInstance.get<Res<VehiclePapers[]>>(BASE, { params: { vehicleIds: vehicleId } });
  return data.data[0] ?? null;
}

export async function uploadVehiclePaper({ vehicleId, documentType, file }: { vehicleId: string; documentType: OnboardingVehicleDocumentType; file: File }) {
  const form = new FormData();
  form.append("document_type", documentType);
  form.append("file", file);
  const { data } = await axiosInstance.post<Res<UploadVehiclePaperResult>>(`${BASE}/${vehicleId}`, form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data.data;
}

export function useVehiclePapers(vehicleId: string | null | undefined) {
  return useQuery({
    queryKey: VEHICLE_PAPERS_QUERY_KEY(vehicleId ?? ""),
    queryFn: () => getVehiclePapers(vehicleId!),
    enabled: Boolean(vehicleId),
  });
}

export function useUploadVehiclePaper() {
  return useMutation({
    mutationFn: uploadVehiclePaper,
    onSuccess: (_res, { vehicleId }) => {
      void queryClient.invalidateQueries({ queryKey: VEHICLE_PAPERS_QUERY_KEY(vehicleId) });
    },
  });
}
