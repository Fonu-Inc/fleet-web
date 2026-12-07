import type { Installer } from "@/shared/utils/partnerDemoSeed";
import {
  Avatar, AvatarFallback,
} from "@/components/shadcn/avatar";
import { initialsOf } from "@/features/partner-installation/utils/installers";
import { cn } from "@/lib/utils";

/**
 * The installer's initials on a yellow circle. ponytail: the design also shows sample profile
 * photos once KYC is complete; they never loaded in the captures, and we have no photo field yet.
 */
export function InstallerAvatar({
  installer, size = "row",
}: {
  installer: Installer;
  size?: "row" | "details";
}) {
  return (
    <Avatar className={cn(
      "shrink-0 !rounded-[50%]",
      size === "details" ? "h-16 w-16" : "h-10 w-10",
    )}
    >
      <AvatarFallback className={cn(
        "bg-primary font-bold text-primary-foreground",
        size === "details" ? "text-lg" : "text-xs",
      )}
      >
        {initialsOf(installer.name)}
      </AvatarFallback>
    </Avatar>
  );
}
