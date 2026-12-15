import type { Installer } from "@/shared/utils/partnerDemoSeed";
import {
  Avatar, AvatarFallback, AvatarImage,
} from "@/components/shadcn/avatar";
import { initialsOf } from "@/features/partner-installation/utils/installers";
import { cn } from "@/lib/utils";

/** The installer's profile photo, or their initials on a yellow circle until one is uploaded. */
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
      {installer.photoUrl && (
        <AvatarImage
          src={installer.photoUrl}
          alt={installer.name}
          className="object-cover"
        />
      )}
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
