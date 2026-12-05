/** Colour keys a partner can brand, with the FleetPro defaults (from the design app). */
export const DEFAULT_BRAND_COLORS = {
  primary_color: "#E6A817",
  accent_color: "#cc9515",
  success_color: "#22956a",
  warning_color: "#d48a06",
  destructive_color: "#ef4444",
  sidebar_bg_color: "#141821",
  sidebar_text_color: "#e5e5e5",
  sidebar_accent_color: "#1f2937",
};

export type BrandColorKey = keyof typeof DEFAULT_BRAND_COLORS;
export type BrandColors = Partial<Record<BrandColorKey, string>>;

/** The CSS variables each colour drives. */
const COLOR_VARS: Record<BrandColorKey, string[]> = {
  primary_color: [
    "--primary",
    "--ring",
    "--sidebar-ring",
    "--sidebar-primary",
  ],
  accent_color: ["--accent"],
  success_color: ["--success"],
  warning_color: ["--warning"],
  destructive_color: ["--destructive"],
  sidebar_bg_color: ["--sidebar-background"],
  sidebar_text_color: ["--sidebar-foreground"],
  sidebar_accent_color: ["--sidebar-accent"],
};

export const isHexColor = (value: unknown): value is string => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);

/** Keys whose value is not a 6-digit hex colour. */
export const invalidColorKeys = (colors: BrandColors) => (Object.keys(colors) as BrandColorKey[]).filter(k => !isHexColor(colors[k]));

/** "#E6A817" → "42 81% 50%", the HSL triplet the theme variables use. */
export function hexToHsl(hex: string) {
  const h = hex.replace(
    "#",
    "",
  );
  const r = Number.parseInt(
    h.substring(
      0,
      2,
    ),
    16,
  ) / 255;
  const g = Number.parseInt(
    h.substring(
      2,
      4,
    ),
    16,
  ) / 255;
  const b = Number.parseInt(
    h.substring(
      4,
      6,
    ),
    16,
  ) / 255;
  const max = Math.max(
    r,
    g,
    b,
  );
  const min = Math.min(
    r,
    g,
    b,
  );
  const l = (max + min) / 2;
  let hue = 0;
  let sat = 0;
  if (max !== min) {
    const d = max - min;
    sat = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r)
      hue = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (max === g)
      hue = ((b - r) / d + 2) / 6;
    else
      hue = ((r - g) / d + 4) / 6;
  }
  return `${Math.round(hue * 360)} ${Math.round(sat * 100)}% ${Math.round(l * 100)}%`;
}

/** A `:root, .dark { … }` rule overriding the theme with every colour that differs from the default. */
export function brandingCss(colors: BrandColors) {
  const rules = (Object.keys(COLOR_VARS) as BrandColorKey[]).flatMap((key) => {
    const value = colors[key];
    if (!isHexColor(value) || value.toLowerCase() === DEFAULT_BRAND_COLORS[key].toLowerCase())
      return [];
    return COLOR_VARS[key].map(v => `${v}: ${hexToHsl(value)} !important;`);
  });
  return rules.length ? `:root, .dark { ${rules.join(" ")} }` : "";
}

/** Read an image file and shrink it to at most `size` px on its longest side, as a PNG data URL. */
export function imageToDataUrl(file: File, size = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("The image could not be read."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("The image could not be read."));
      img.onload = () => {
        const scale = Math.min(
          1,
          size / Math.max(
            img.width || size,
            img.height || size,
          ),
        );
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(
          1,
          Math.round((img.width || size) * scale),
        );
        canvas.height = Math.max(
          1,
          Math.round((img.height || size) * scale),
        );
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(
          img,
          0,
          0,
          canvas.width,
          canvas.height,
        );
        resolve(canvas.toDataURL("image/png"));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
