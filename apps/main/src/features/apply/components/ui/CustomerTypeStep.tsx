import type { ApplicantCustomerType } from "@truckmoov/app-core/apply/applyTypes";

import { useQuery } from "@tanstack/react-query";
import { getPublicFeaturesQueryOptions } from "@truckmoov/api/auth";
import { ENTERPRISE_EBOD_NOTICE } from "@truckmoov/app-core/apply/applyTypes";
import {
  ArrowRight,
  Building2,
  Check,
  Truck,
} from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/shadcn/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import { cn } from "@/lib/utils";

type CustomerTypeStepProps = {
  value: ApplicantCustomerType | null;
  onChange: (value: ApplicantCustomerType) => void;
  onNext: () => void;
};

const OPTIONS: {
  id: ApplicantCustomerType;
  title: string;
  subtitle: string;
  icon: typeof Building2;
  points: string[];
}[] = [
  {
    id: "enterprise",
    title: "Enterprise Customer",
    subtitle: "For companies or organisations looking to track and manage their business vehicles.",
    icon: Building2,
    points: [
      "You operate as a registered company or organization",
      "Your vehicles are used for business, such as haulage or deliveries",
      "No limit on the number of vehicles",
      "Manage company vehicles, drivers and jobs",
      "Manage fleet devices",
      "Manage SIM cards and connectivity",
      "Request and purchase fleet services",
      "Track fleet activities, installations, and service status",
    ],
  },
  {
    id: "owner_operator",
    title: "Owner Operator / Individual Customer",
    subtitle: "For individuals who want tracking devices for their own vehicles.",
    icon: Truck,
    points: [
      "Track your own vehicles, for example your four cars",
      "Maximum of 10 vehicles",
      "Request up to 10 devices",
      "Manage personal vehicles",
      "Manage your tracking devices",
      "Manage SIM cards and connectivity",
      "Request and purchase tracking services",
      "Track vehicle, device, and installation status",
    ],
  },
];

export function CustomerTypeStep({
  value,
  onChange,
  onNext,
}: CustomerTypeStepProps) {
  const [
    selection,
    setSelection,
  ] = useState<ApplicantCustomerType | null>(value);
  const [
    ebodOpen,
    setEbodOpen,
  ] = useState(false);
  const featuresQuery = useQuery(getPublicFeaturesQueryOptions());
  const options = OPTIONS.filter(option => featuresQuery.data?.data?.[option.id] === true);
  const single = options.length === 1;
  const picked = single ? options[0]?.id : selection;
  const chosen = picked === "owner_operator" && options.some(option => option.id === picked) ? picked : null;

  function handleContinue() {
    if (!chosen)
      return;
    onChange(chosen);
    onNext();
  }

  if (featuresQuery.isLoading)
    return <div className="h-64 animate-pulse rounded-2xl bg-muted/40" />;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-foreground">{single ? "Your account type" : "What type of customer are you?"}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {single ? "Here's what this account includes." : "Select the option that best describes you to get started with the right onboarding process."}
        </p>
      </div>

      <div className={cn(
        "grid gap-4",
        options.length > 1 && "sm:grid-cols-2",
      )}
      >
        {options.map((option) => {
          const selected = chosen === option.id;

          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={selected}
              onClick={() => option.id === "enterprise" ? setEbodOpen(true) : setSelection(option.id)}
              className={cn(
                "group relative rounded-2xl border text-left transition-all",
                single ? "p-4" : "p-5",
                selected
                  ? "border-primary bg-primary/5 shadow-sm ring-2 ring-primary/20"
                  : "border-border/70 bg-card/50 hover:border-primary/40",
              )}
            >
              <div className={cn(
                "flex items-start",
                single ? "gap-4" : "justify-between",
              )}
              >
                <div
                  className={cn(
                    "flex h-11 w-11 items-center justify-center rounded-xl",
                    selected ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
                  )}
                >
                  <option.icon className="h-5 w-5" />
                </div>
                {single
                  ? (
                      <div>
                        <p className="text-base font-semibold text-foreground">{option.title}</p>
                        <p className="mt-1 text-xs font-medium text-primary">{option.subtitle}</p>
                      </div>
                    )
                  : selected && (
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground">
                      <Check className="h-3.5 w-3.5" />
                    </span>
                  )}
              </div>
              {!single && (
                <>
                  <p className="mt-6 text-base font-semibold text-foreground">{option.title}</p>
                  <p className="mt-1.5 text-xs font-medium text-primary">{option.subtitle}</p>
                </>
              )}
              <ul className={cn(
                single ? "mt-4 grid gap-x-6 gap-y-2 sm:grid-cols-2" : "mt-5 space-y-2.5",
              )}
              >
                {option.points.map(point => (
                  <li
                    key={point}
                    className="flex items-start gap-2 text-xs text-muted-foreground"
                  >
                    <Check className="mt-0.5 h-3 w-3 shrink-0 text-primary" />
                    {point}
                  </li>
                ))}
              </ul>
            </button>
          );
        })}
      </div>

      <div className="flex justify-end border-t border-border/60 pt-6">
        <Button
          size="lg"
          className="min-w-40"
          disabled={!chosen}
          onClick={handleContinue}
        >
          Continue
          <ArrowRight className="ml-2 h-4 w-4" />
        </Button>
      </div>

      <Dialog
        open={ebodOpen}
        onOpenChange={setEbodOpen}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{ENTERPRISE_EBOD_NOTICE.title}</DialogTitle>
            <DialogDescription>{ENTERPRISE_EBOD_NOTICE.description}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button onClick={() => setEbodOpen(false)}>
              Okay
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
