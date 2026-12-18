import type {
  BillingParty, ReceiptData,
} from "@/lib/receiptPdf";
import { useState } from "react";
import { toast } from "sonner";
import { loadBilledTo } from "./billingDocuments";
import { downloadDocument } from "./billingHelpers";

export function useBillingDownload<T>(
  fetchDetail: (id: string) => Promise<T>,
  build: (detail: T, billedTo: BillingParty) => ReceiptData,
) {
  const [
    busyId,
    setBusyId,
  ] = useState<string | null>(null);

  const download = async (id: string) => {
    setBusyId(id);
    try {
      const [
        detail,
        billedTo,
      ] = await Promise.all([
        fetchDetail(id),
        loadBilledTo(),
      ]);
      await downloadDocument(build(
        detail,
        billedTo,
      ));
    }
    catch {
      toast.error("Could not prepare the download. Try again.");
    }
    finally {
      setBusyId(null);
    }
  };

  return {
    download, busyId,
  };
}
