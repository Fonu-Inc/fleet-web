import type { SystemInstaller } from "@truckmoov/api/auth";
import { cn } from "@/lib/utils";

/** The design's round initials avatar for an installer (the API has no photo). */
export function InstallerAvatar({
  installer, size = "md",
}: {
  installer: Pick<SystemInstaller, "firstName" | "lastName">;
  size?: "md" | "lg";
}) {
  const initials = `${installer.firstName.charAt(0)}${installer.lastName.charAt(0)}`.toUpperCase();
  return (
    <span className={cn(
      "relative flex shrink-0 overflow-hidden rounded-full",
      size === "lg" ? "h-16 w-16" : "h-10 w-10",
    )}
    >
      <span className={cn(
        "flex h-full w-full items-center justify-center rounded-full bg-primary font-bold text-primary-foreground",
        size === "lg" ? "text-lg" : "text-xs",
      )}
      >
        {initials}
      </span>
    </span>
  );
}
