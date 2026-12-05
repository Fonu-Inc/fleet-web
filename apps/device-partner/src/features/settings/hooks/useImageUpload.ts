import { useState } from "react";
import { toast } from "sonner";
import { imageToDataUrl } from "@/shared/utils/branding";

const MAX_BYTES = 2 * 1024 * 1024;

/** Upload and remove handlers for a branding image kept as a data URL. */
export function useImageUpload(save: (value: string | null) => void, label: string) {
  const [
    busy,
    setBusy,
  ] = useState(false);
  const upload = async (file?: File) => {
    if (!file)
      return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please choose an image file.");
      return;
    }
    if (file.size > MAX_BYTES) {
      toast.error("The image is larger than 2MB. Please choose a smaller one.");
      return;
    }
    setBusy(true);
    try {
      save(await imageToDataUrl(file));
      toast.success(`${label} updated.`);
    }
    catch {
      toast.error("The image could not be read. Please try another file.");
    }
    finally {
      setBusy(false);
    }
  };
  const remove = () => {
    save(null);
    toast.success(`${label} removed.`);
  };
  return {
    busy,
    upload,
    remove,
  };
}
