import { MapPin } from "lucide-react";
import { Badge } from "@/components/shadcn/badge";

export function NoMapPinBadge() {
  return (
    <Badge
      variant="installationAttention"
      className="gap-1.5 whitespace-nowrap rounded-full px-2.5"
    >
      <MapPin className="h-3 w-3" />
      No map pin
    </Badge>
  );
}
