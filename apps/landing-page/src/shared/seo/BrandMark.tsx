import { readFileSync } from "node:fs";
import { join } from "node:path";

// Read once at build time: every route that draws the mark is force-static and prerendered.
const MARK_SRC = `data:image/png;base64,${readFileSync(join(
  process.cwd(),
  "public/brand/fleetpro-mark.png",
)).toString("base64")}`;
const MARK_WIDTH = 115;
const MARK_HEIGHT = 107;

/**
 * The FleetPro mark (the design app's icon, public/brand/fleetpro-mark.png) for the generated
 * Apple icon and social card. `background` puts it on an opaque square tile, as home-screen
 * icons need; without it the mark is drawn on its own.
 */
export function BrandMark({
  size,
  background,
}: {
  size: number;
  background?: string;
}) {
  const markWidth = Math.round(size * (background ? 0.7 : 1));
  const markHeight = Math.round(markWidth * MARK_HEIGHT / MARK_WIDTH);
  const mark = (
    <img
      src={MARK_SRC}
      width={markWidth}
      height={markHeight}
      alt=""
    />
  );

  if (!background)
    return mark;

  return (
    <div
      style={{
        width: size,
        height: size,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background,
      }}
    >
      {mark}
    </div>
  );
}
