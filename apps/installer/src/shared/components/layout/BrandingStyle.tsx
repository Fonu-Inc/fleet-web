import { usePartnerProfileStore } from "@/shared/stores/partnerProfileStore";
import { brandingCss } from "@/shared/utils/branding";

/** Applies the partner's saved portal colours (Settings → Branding) over the theme. */
export function BrandingStyle() {
  const css = brandingCss(usePartnerProfileStore(s => s.colors));
  return css ? <style data-device-partner-branding>{css}</style> : null;
}
