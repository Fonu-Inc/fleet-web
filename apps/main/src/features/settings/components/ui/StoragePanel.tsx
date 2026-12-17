import { useTenantStorageUsage } from "@truckmoov/api/auth";
import { subscriptionPlanName } from "@truckmoov/app-core/apply/subscriptionPlan";
import { formatBytes } from "@truckmoov/app-core/utils/general-utils";
import {
  AlertTriangle, Archive, Database, FileText, Folder, HardDrive, ImageIcon, Info, Receipt, ShieldCheck, TrendingUp,
} from "lucide-react";
import { useNavigate } from "react-router";
import { Button } from "@/components/shadcn/button";
import { Progress } from "@/components/shadcn/progress";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/shadcn/table";
import { useIsOwnerOperatorAccount } from "@/features/auth/hooks/useOrganizationType";

const STORAGE_CATEGORIES = [
  {
    key: "pod", label: "Proof of Delivery (POD) photos", icon: ImageIcon,
  },
  {
    key: "waybill", label: "Waybill scans & extractions", icon: Receipt,
  },
  {
    key: "compliance", label: "Compliance documents", icon: ShieldCheck,
  },
  {
    key: "kyc", label: "KYC documents", icon: FileText,
  },
  {
    key: "other", label: "Other files (logos, ticket attachments, email)", icon: Folder,
  },
];

const DELIVERY_FILE_KEYS = new Set([
  "pod",
  "waybill",
]);

const STORAGE_TIPS = [
  {
    key: "pod", title: "Keep POD photos lean", body: "Every proof of delivery photo counts towards your storage, so ask drivers to attach only the photos a delivery needs.",
  },
  {
    key: "waybill", title: "Scan waybills at a lower resolution", body: "Files are stored as uploaded, so a smaller scan uses less of your storage.",
  },
  {
    key: "compliance", title: "Remove expired compliance docs", body: "Outdated insurance, FRSC and roadworthiness scans can be safely deleted after renewal.",
  },
  {
    key: "more", title: "Ask for more storage", body: "Your subscription has one storage allowance. If you need more, raise a support ticket and Fonu will review it.",
  },
];

type CategoryUsage = {
  files: number | null; bytes: number | null; unsizedFiles: number;
};

export function StoragePanel() {
  const navigate = useNavigate();
  const individual = useIsOwnerOperatorAccount();
  const usage = useTenantStorageUsage().data?.data;
  const planLabel = usage?.planName ? subscriptionPlanName(usage.planName) : null;

  // Every category comes from the server with the total, so they always agree.
  // A category the server could not count (null bytes) shows "-".
  const byKey: Record<string, CategoryUsage | undefined> = Object.fromEntries((usage?.categories ?? [])
    .filter(category => category.bytes !== null)
    .map(category => [
      category.key,
      category,
    ]));
  const rows = STORAGE_CATEGORIES.map(category => ({
    ...category, usage: byKey[category.key],
  }));
  const knownRows = rows.filter(row => row.usage);
  // A fleet category the server could not count makes file totals and the largest category partial.
  const partial = !!usage && rows.some(row => row.key !== "other" && !row.usage);
  const categoryBytes = usage?.usedBytes ?? 0;
  const totalFiles = knownRows.length && !partial ? knownRows.reduce(
    (sum, row) => sum + (row.usage?.files ?? 0),
    0,
  ) : null;
  const largest = partial ? undefined : knownRows.reduce<(typeof rows)[number] | undefined>(
    (max, row) => ((row.usage?.bytes ?? 0) > (max?.usage?.bytes ?? 0) ? row : max),
    undefined,
  );

  const usedBytes = usage?.usedBytes ?? null;
  const limitBytes = usage?.limitBytes ?? null;
  const percentage = usedBytes !== null && limitBytes ? Math.min(
    100,
    (usedBytes / limitBytes) * 100,
  ) : null;
  // Uploads are refused against the stored counter, so the warning follows it rather than the recount.
  const enforcedBytes = usage?.enforcedUsedBytes ?? usedBytes;
  const enforcedPercentage = enforcedBytes !== null && limitBytes ? (enforcedBytes / limitBytes) * 100 : null;
  const near = enforcedPercentage !== null && enforcedPercentage >= 80 && enforcedPercentage < 100;
  const over = enforcedPercentage !== null && enforcedPercentage >= 100;
  const limitLabel = usage ? (limitBytes === null ? "unlimited" : formatBytes(limitBytes)) : "-";

  const kpiTiles = [
    {
      label: "Storage used", value: formatBytes(usedBytes), icon: HardDrive, chip: "bg-primary/10", iconClass: "text-primary", footer: `of ${limitLabel} on ${planLabel ?? "your subscription"}`, footerClass: "",
    },
    {
      label: "Remaining",
      value: !usage ? "-" : limitBytes === null ? "∞" : formatBytes(Math.max(
        0,
        limitBytes - (usedBytes ?? 0),
      )),
      icon: Database,
      chip: "bg-success/10",
      iconClass: "text-success",
      footer: !usage ? "-" : percentage === null ? "No plan limit" : `${(100 - percentage).toFixed(0)}% capacity free`,
      footerClass: "",
    },
    {
      label: "Total files", value: totalFiles === null ? "-" : totalFiles.toLocaleString(), icon: Archive, chip: "bg-warning/10", iconClass: "text-warning", footer: partial ? (individual ? "Some files couldn't be counted right now" : "Fleet files couldn't be counted right now") : (individual ? "Across KYC & compliance documents" : "Across PODs, waybills, KYC & compliance"), footerClass: "",
    },
    {
      label: "Largest category", value: formatBytes(largest?.usage?.bytes), icon: TrendingUp, chip: "bg-accent/10", iconClass: "text-accent-foreground", footer: partial ? (individual ? "Some files couldn't be counted right now" : "Fleet files couldn't be counted right now") : largest?.label ?? "-", footerClass: " truncate",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpiTiles.map(tile => (
          <div
            key={tile.label}
            className="rounded-2xl surface-sleek text-card-foreground"
          >
            <div className="p-6 flex flex-row items-center gap-3 space-y-0 pb-2">
              <div className={`h-10 w-10 rounded-md ${tile.chip} flex items-center justify-center shrink-0`}>
                <tile.icon className={`h-5 w-5 ${tile.iconClass}`} />
              </div>
              <div className="min-w-0">
                <p className="text-muted-foreground text-xs">{tile.label}</p>
                <h3 className="font-semibold tracking-tight text-foreground font-display text-xl truncate">{tile.value}</h3>
              </div>
            </div>
            <div className={`p-6 pt-0 text-xs text-muted-foreground${tile.footerClass}`}>{tile.footer}</div>
          </div>
        ))}
      </div>

      <div className="rounded-2xl surface-sleek text-card-foreground">
        <div className="flex flex-col space-y-1.5 p-6 pb-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold leading-none tracking-tight text-foreground font-display">Plan storage</h3>
              <p className="text-sm text-muted-foreground">
                {`Your ${planLabel ?? "subscription"} includes ${limitLabel} of storage.`}
              </p>
            </div>
          </div>
        </div>
        <div className="p-6 pt-0 space-y-4">
          <div className="flex items-end justify-between">
            <div>
              <div className="text-3xl font-semibold leading-none">{formatBytes(usedBytes)}</div>
              <div className="text-xs text-muted-foreground mt-1">
                used of
                {" "}
                {limitLabel}
              </div>
            </div>
            {percentage !== null && (
              <div className={`text-2xl font-semibold ${over ? "text-destructive" : near ? "text-warning" : "text-muted-foreground"}`}>
                {percentage.toFixed(0)}
                %
              </div>
            )}
          </div>
          {percentage !== null && (
            <Progress
              value={percentage}
              className={over ? "[&>div]:bg-destructive" : near ? "[&>div]:bg-warning" : ""}
            />
          )}
          {(near || over) && limitBytes !== null && (
            <div className="flex items-start gap-2 rounded-md border border-warning/30 bg-warning/5 p-3 text-sm">
              <AlertTriangle className="h-4 w-4 mt-0.5 text-warning shrink-0" />
              <div className="flex-1">
                {over
                  ? `You're over the ${formatBytes(limitBytes)} storage limit on your subscription. New uploads may be blocked. Free up space or ask support for more.`
                  : `You've used ${enforcedPercentage?.toFixed(0)}% of your ${formatBytes(limitBytes)} storage. Free up space or ask support for more to avoid disruption.`}
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => navigate("/help")}
              >
                Contact support
              </Button>
            </div>
          )}
        </div>
      </div>

      <div className="rounded-2xl surface-sleek text-card-foreground">
        <div className="flex flex-col space-y-1.5 p-6 pb-4">
          <h3 className="text-base font-semibold leading-none tracking-tight text-foreground font-display">What's taking space</h3>
          <p className="text-sm text-muted-foreground">Storage broken down by file category</p>
        </div>
        <div className="p-6 pt-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Category</TableHead>
                <TableHead className="text-right">Files</TableHead>
                <TableHead className="text-right">Size</TableHead>
                <TableHead className="w-[35%]">Share</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.filter(category => !individual || !DELIVERY_FILE_KEYS.has(category.key)).map((category) => {
                const share = !category.usage ? null : categoryBytes > 0 ? ((category.usage.bytes ?? 0) / categoryBytes) * 100 : 0;
                return (
                  <TableRow key={category.key}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <category.icon className="h-4 w-4 text-muted-foreground" />
                        <span className="font-medium">{category.label}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{category.usage?.files != null ? category.usage.files.toLocaleString() : "-"}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatBytes(category.usage?.bytes)}
                      {!!category.usage?.unsizedFiles && (
                        <div className="text-xs text-muted-foreground">
                          {category.usage.unsizedFiles.toLocaleString()}
                          {" "}
                          older file(s) not sized
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Progress
                          value={share ?? 0}
                          className="h-2"
                        />
                        <span className="text-xs text-muted-foreground w-10 text-right tabular-nums">{share === null ? "-" : `${share.toFixed(0)}%`}</span>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </div>

      <div className="rounded-2xl surface-sleek text-card-foreground">
        <div className="flex flex-col space-y-1.5 p-6 pb-4">
          <h3 className="font-semibold tracking-tight text-foreground font-display text-base">Ways to free up space</h3>
          <p className="text-sm text-muted-foreground">Keep within your subscription's storage allowance</p>
        </div>
        <div className="p-6 pt-0 grid gap-3 sm:grid-cols-2">
          {STORAGE_TIPS.filter(tip => !individual || !DELIVERY_FILE_KEYS.has(tip.key)).map(tip => (
            <div
              key={tip.title}
              className="flex items-start gap-3 rounded-md border p-3 text-sm"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                <Info className="h-5 w-5 text-primary" />
              </div>
              <div className="min-w-0">
                <div className="font-medium mb-1">{tip.title}</div>
                <p className="text-xs text-muted-foreground">{tip.body}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
