import fleetProMark from "../../assets/fleetpro-mark.png";

/** The FleetPro mark (Figma "FleetPro Powered by MTN"); the wordmark beside it is text so it reads in both themes. */
export function FleetProMark({ className }: { className?: string }) {
  return (
    <img
      src={fleetProMark}
      alt=""
      aria-hidden="true"
      className={`shrink-0 object-contain ${className ?? ""}`}
    />
  );
}
