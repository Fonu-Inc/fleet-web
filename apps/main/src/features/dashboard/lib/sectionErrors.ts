import { toast } from "sonner";

const TOAST_ID = "overview-section-errors";
const failing = new Map<string, () => void>();

function show() {
  if (failing.size === 0) {
    toast.dismiss(TOAST_ID);
    return;
  }
  const names = [...failing.keys()];
  toast.error(
    names.length === 1 ? `Couldn't load ${names[0]}` : `Couldn't load ${names.length} sections`,
    {
      id: TOAST_ID,
      duration: Number.POSITIVE_INFINITY,
      description: names.length === 1 ? undefined : names.join(", "),
      action: {
        label: "Try again",
        onClick: () => [...failing.values()].forEach(retry => retry()),
      },
    },
  );
}

/** One toast for every overview section whose query failed. */
export function reportSectionError(name: string, retry: () => void) {
  failing.set(
    name,
    retry,
  );
  show();
}

export function clearSectionError(name: string) {
  if (failing.delete(name))
    show();
}
