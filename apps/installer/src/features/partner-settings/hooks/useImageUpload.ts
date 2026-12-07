import { useState } from "react";
import { toast } from "sonner";
import { imageToDataUrl } from "@/shared/utils/branding";

const MAX_BYTES = 2 * 1024 * 1024;

/** Upload and remove handlers for a branding image. `save` gets the data URL and the file itself. */
export function useImageUpload(save: (value: string | null, file?: File) => void | Promise<void>, label: string) {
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
      await save(
        await imageToDataUrl(file),
        file,
      );
      toast.success(`${label} updated.`);
    }
    catch (error) {
      toast.error((error as Error)?.message || "The image could not be read. Please try another file.");
    }
    finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    try {
      await save(null);
      toast.success(`${label} removed.`);
    }
    catch (error) {
      toast.error((error as Error).message);
    }
  };
  return {
    busy,
    upload,
    remove,
  };
}
