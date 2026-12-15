import Image from "next/image";

type LogoProps = {
  alt?: string;
  className?: string;
  /** Preload it (above the fold: the header). */
  priority?: boolean;
  /** "header": the wordmark with the FleetPro "P" mark (the app icon) in place of the truck tile. */
  variant?: "default" | "header";
};

/** FleetPro wordmark (Figma 210x77). */
export function Logo({
  alt = "FleetPro Enterprise",
  className,
  priority = false,
  variant = "default",
}: LogoProps) {
  return (
    <Image
      src={variant === "header" ? "/brand/header-logo.png" : "/brand/logo.png"}
      alt={alt}
      width={210}
      height={77}
      preload={priority}
      className={className}
    />
  );
}
