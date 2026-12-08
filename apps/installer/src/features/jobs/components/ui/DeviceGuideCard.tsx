import { ChevronDown } from "lucide-react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/shadcn/collapsible";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/shared/components/ui/Card";

/**
 * The design's "Device Installation & Setup" card (`GWe`), one per device model on the job.
 *
 * ponytail: the installer API has no device-model record (brand, features, photos, installation
 * guide, wiring notes, setup sequence, troubleshooting commands), so those show the design's own
 * empty copy. Wire them when the job detail carries the model.
 */
export function DeviceGuideCard({
  manufacturer, model, deviceType,
}: {
  manufacturer: string;
  model: string;
  deviceType: string | null;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Device Installation & Setup</CardTitle>
        <CardDescription>{`${manufacturer} ${model}: what the device partner recorded for fitting and setting up this model.`}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5 text-sm">
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            [
              "Brand",
              "-",
            ],
            [
              "Manufacturer and Model",
              `${manufacturer} ${model}`,
            ],
            [
              "Device Type",
              deviceType || "-",
            ],
          ].map(([
            label,
            value,
          ]) => (
            <div
              key={label}
              className="rounded-xl border p-3"
            >
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
              <p className="mt-0.5 font-medium">{value}</p>
            </div>
          ))}
        </div>
        <div className="space-y-2">
          <p className="font-semibold">Features</p>
          <div className="flex flex-wrap gap-1.5">
            <span className="text-muted-foreground">Basic tracking</span>
          </div>
        </div>
        <Collapsible defaultOpen>
          <CollapsibleTrigger className="flex w-full items-center justify-between text-left font-semibold">
            Installation Guide and Wiring Notes
            <ChevronDown className="h-4 w-4 shrink-0" />
          </CollapsibleTrigger>
          <CollapsibleContent className="grid gap-3 pt-3 sm:grid-cols-2">
            <div className="rounded-xl border p-3">
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Installation Guide</p>
              <p className="mt-1 whitespace-pre-line">No guide provided.</p>
            </div>
            <div className="rounded-xl border p-3">
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Wiring Notes</p>
              <p className="mt-1 whitespace-pre-line">No wiring notes provided.</p>
            </div>
          </CollapsibleContent>
        </Collapsible>
        <div className="space-y-2">
          <p className="font-semibold">Setup Sequence</p>
          <p className="text-muted-foreground">The system sends these for you once the device is linked to its vehicle.</p>
          <ol className="space-y-2">
            <li className="rounded-xl border border-dashed bg-muted/30 p-3">1. Start: device linked to vehicle</li>
            <li className="rounded-xl border border-dashed bg-muted/30 p-3">2. End: wait for device report, then confirmed</li>
          </ol>
        </div>
      </CardContent>
    </Card>
  );
}
