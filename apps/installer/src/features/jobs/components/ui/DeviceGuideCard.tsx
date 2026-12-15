import type { InstallerDeviceGuide } from "@truckmoov/api/auth";
import { ChevronDown } from "lucide-react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/shadcn/collapsible";
import {
  DEFAULT_SEQUENCE, describeStep, featureLabel,
} from "@/features/jobs/utils/deviceGuide";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/shared/components/ui/Card";

/** The design's "Device Installation & Setup" card, one per device model on the job. */
export function DeviceGuideCard({
  manufacturer, model, deviceType, guide,
}: {
  manufacturer: string;
  model: string;
  deviceType: string | null;
  guide?: InstallerDeviceGuide;
}) {
  const features = guide?.features ?? [];
  const sequence = guide?.setupSequence.length ? guide.setupSequence : null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Device Installation & Setup</CardTitle>
        <CardDescription>
          {guide?.source === "catalog"
            ? `${manufacturer} ${model}: the platform's record for fitting and setting up this model.`
            : `${manufacturer} ${model}: what the device partner recorded for fitting and setting up this model.`}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5 text-sm">
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            [
              "Brand",
              guide?.brand || "-",
            ],
            [
              "Manufacturer and Model",
              `${manufacturer} ${model}`,
            ],
            [
              "Device Type",
              guide?.deviceType || deviceType || "-",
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
            {features.length
              ? features.map(f => (
                  <span
                    key={f}
                    className="rounded-full border bg-muted/40 px-2.5 py-0.5 text-xs font-medium"
                  >
                    {featureLabel(f)}
                  </span>
                ))
              : <span className="text-muted-foreground">Basic tracking</span>}
          </div>
        </div>
        {!!guide?.photoUrls.length && (
          <div className="flex flex-wrap gap-2">
            {guide.photoUrls.map((url, i) => (
              <a
                key={url}
                href={url}
                target="_blank"
                rel="noreferrer"
              >
                <img
                  src={url}
                  alt={`${manufacturer} ${model} photo ${i + 1}`}
                  className="h-20 w-20 rounded-lg border object-cover"
                />
              </a>
            ))}
          </div>
        )}
        <Collapsible defaultOpen>
          <CollapsibleTrigger className="flex w-full items-center justify-between text-left font-semibold">
            Installation Guide and Wiring Notes
            <ChevronDown className="h-4 w-4 shrink-0" />
          </CollapsibleTrigger>
          <CollapsibleContent className="grid gap-3 pt-3 sm:grid-cols-2">
            <div className="rounded-xl border p-3">
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Installation Guide</p>
              <p className="mt-1 whitespace-pre-line">{guide?.installGuide || "No guide provided."}</p>
            </div>
            <div className="rounded-xl border p-3">
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Wiring Notes</p>
              <p className="mt-1 whitespace-pre-line">{guide?.wiringNotes || "No wiring notes provided."}</p>
            </div>
          </CollapsibleContent>
        </Collapsible>
        <div className="space-y-2">
          <p className="font-semibold">Setup Sequence</p>
          <p className="text-muted-foreground">The system sends these for you once the device is linked to its vehicle.</p>
          <ol className="space-y-2">
            {(sequence ?? DEFAULT_SEQUENCE).map((step, i) => {
              const {
                text, command,
              } = describeStep(
                step,
                guide?.commands ?? [],
              );
              return (
                <li
                  // eslint-disable-next-line react/no-array-index-key -- steps may repeat
                  key={i}
                  className={sequence ? "rounded-xl border p-3" : "rounded-xl border border-dashed bg-muted/30 p-3"}
                >
                  {`${i + 1}. ${text}`}
                  {command && <code className="ml-2 rounded bg-muted px-1.5 py-0.5 text-xs">{command}</code>}
                </li>
              );
            })}
          </ol>
        </div>
        {!!guide?.commands.length && (
          <div className="space-y-2">
            <p className="font-semibold">Commands</p>
            <ul className="space-y-1.5">
              {guide.commands.map(c => (
                <li
                  key={c.name}
                  className="flex flex-wrap items-center gap-2"
                >
                  <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{c.command}</code>
                  <span>{c.name}</span>
                  {c.description && <span className="text-muted-foreground">{`· ${c.description}`}</span>}
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
