import { axiosInstance } from "../lib/axios-instance";

type Mode = "new" | "restock";
type Model = { manufacturer: string; model: string; mode: Mode };
export type ManufacturerStockPreview = {
  groups: (Model & { quantity: number; newUnits: number; skipped: number; currentAvailable: number; projectedAvailable: number })[];
  fingerprint: string;
  canUpload: boolean;
  issueCount: number;
  issues: { line: number; reason: string }[];
};
export type ManufacturerStockReceipt = {
  groups: (Model & { added: number; skipped: number; held: number; available: number })[];
};

async function send<T>(action: "preview" | "import", file: File, fingerprint?: string) {
  const body = new FormData();
  body.append("file", file);
  if (fingerprint)
    body.append("fingerprint", fingerprint);
  const response = await axiosInstance.post<{ data: T }>(`/auth/system/devices/manufacturer-stock/${action}`, body, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return response.data.data;
}
export const previewManufacturerStock = (file: File) => send<ManufacturerStockPreview>("preview", file);
export const uploadManufacturerStock = (file: File, fingerprint: string) => send<ManufacturerStockReceipt>("import", file, fingerprint);
