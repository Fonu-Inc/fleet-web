import { ImageResponse } from "next/og";
import { BrandMark } from "@/shared/seo/BrandMark";

// Static export has no server to render this icon on demand.
export const dynamic = "force-static";

export const size = {
  width: 180, height: 180,
};
export const contentType = "image/png";

/** Home-screen icon for iPhone and iPad (iOS rounds the corners itself). */
export default function AppleIcon() {
  return new ImageResponse(
    <BrandMark
      size={180}
      background="#000000"
    />,
    size,
  );
}
