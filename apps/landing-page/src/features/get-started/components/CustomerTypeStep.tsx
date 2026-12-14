"use client";

import type { ApplicantCustomerType } from "@truckmoov/app-core/apply/applyTypes";
import { useQuery } from "@tanstack/react-query";
import { getPublicFeaturesQueryOptions } from "@truckmoov/api/auth";
import { ENTERPRISE_EBOD_NOTICE } from "@truckmoov/app-core/apply/applyTypes";
import { Check } from "lucide-react";
import { useState } from "react";
import { ApplicantTypeCard } from "@/features/get-started/components/ApplicantTypeCard";
import { DialogFooter } from "@/features/get-started/components/DialogFooter";
import {
  LoadingBlock,
  StepHeading,
  StepLayout,
} from "@/features/get-started/components/StepParts";
import { SubDialog } from "@/features/get-started/components/SubDialog";
import {
  CUSTOMER_TYPES,
  PRIMARY_BUTTON_CLASS,
} from "@/features/get-started/utils/getStartedContent";

// First screen (main app: CustomerTypeStep). The type decides the fields and documents asked for.
export function CustomerTypeStep({
  value,
  onChange,
  onBack,
}: {
  value: ApplicantCustomerType | null;
  onChange: (value: ApplicantCustomerType) => void;
  onBack: () => void;
}) {
  const [
    selection,
    setSelection,
  ] = useState<ApplicantCustomerType | null>(value);
  const [
    ebodOpen,
    setEbodOpen,
  ] = useState(false);
  const featuresQuery = useQuery(getPublicFeaturesQueryOptions());
  const roots = featuresQuery.data?.data;
  // Enterprise always shows: picking it explains that enterprise onboarding is on EBOD.
  const types = CUSTOMER_TYPES.filter(type => type.id === "enterprise" || roots?.[type.id] === true);
  const selected = types.find(type => type.id === selection && type.id === "owner_operator");

  if (featuresQuery.isLoading)
    return <StepLayout><LoadingBlock /></StepLayout>;

  return (
    <StepLayout
      footer={(
        <DialogFooter
          onBack={onBack}
          backMuted
          continueLabel="Continue"
          continueDisabled={!selected}
          onContinue={() => selected && onChange(selected.id)}
        />
      )}
    >
      <StepHeading
        title="What type of customer are you?"
        description="Select the option that best describes you to get started with the right onboarding process."
      />
      <div className={types.length > 1 ? "mt-[30px] grid gap-[9px] sm:grid-cols-2" : "mt-[30px] grid gap-[9px]"}>
        {types.map(type => (
          <ApplicantTypeCard
            key={type.id}
            title={type.title}
            description={type.description}
            illustration={type.illustration}
            illustrationWidth={type.illustrationWidth}
            illustrationHeight={type.illustrationHeight}
            illustrationClassName={type.illustrationClassName}
            selected={selected?.id === type.id}
            onSelect={() => type.id === "enterprise" ? setEbodOpen(true) : setSelection(type.id)}
          />
        ))}
      </div>
      {selected && (
        <ul className="mt-6 space-y-2.5 rounded-[20px] bg-surface px-5 py-4">
          {selected.points.map(point => (
            <li
              key={point}
              className="flex items-start gap-2.5 text-xs leading-[17px] text-heading"
            >
              <Check
                className="mt-px size-3.5 shrink-0 text-brand-deep"
                strokeWidth={3}
              />
              {point}
            </li>
          ))}
        </ul>
      )}
      <SubDialog
        open={ebodOpen}
        onOpenChange={setEbodOpen}
        title={ENTERPRISE_EBOD_NOTICE.title}
        description={ENTERPRISE_EBOD_NOTICE.description}
        className="sm:max-w-md"
        footer={(
          <button
            type="button"
            className={PRIMARY_BUTTON_CLASS}
            onClick={() => setEbodOpen(false)}
          >
            Okay
          </button>
        )}
      />
    </StepLayout>
  );
}
