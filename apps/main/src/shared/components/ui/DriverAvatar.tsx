import { User } from "lucide-react";
import {
  Avatar, AvatarFallback, AvatarImage,
} from "@/components/shadcn/avatar";

/**
 * The design app's circular driver portrait (`pq`): the photo when there is one, else a
 * person icon. Used wherever a driver row has a visual (overview, My Drivers).
 *
 * ponytail: no driver endpoint returns a photo yet, so every driver shows the icon; pass
 * `avatarUrl` once `GET /fleet/drivers` sends one.
 */
export function DriverAvatar({
  name, avatarUrl,
}: {
  name: string;
  avatarUrl?: string | null;
}) {
  return (
    <Avatar
      data-row-visual
      className="h-10 w-10 shrink-0 !rounded-[50%]"
      title="Driver picture"
    >
      <AvatarImage
        src={avatarUrl ?? undefined}
        alt={`Driver picture: ${name}`}
        className="object-cover"
      />
      <AvatarFallback
        className="!rounded-[50%] text-muted-foreground"
        aria-label="Driver picture unavailable"
      >
        <User className="h-5 w-5" />
      </AvatarFallback>
    </Avatar>
  );
}
