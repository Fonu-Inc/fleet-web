"use client";

import type { ApplicantCustomerType } from "@truckmoov/app-core/apply/applyTypes";
import { useQuery } from "@tanstack/react-query";
import { getPublicFeaturesQueryOptions } from "@truckmoov/api/auth";
import { Check } from "lucide-react";
import { useState } from "react";
import { ApplicantTypeCard } from "@/features/get-started/components/ApplicantTypeCard";
import { DialogFooter } from "@/features/get-started/components/DialogFooter";
import {
  LoadingBlock,
  Notice,
  StepHeading,
  StepLayout,
} from "@/features/get-started/components/StepParts";
import { CUSTOMER_TYPES } from "@/features/get-started/utils/getStartedContent";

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
  const featuresQuery = useQuery(getPublicFeaturesQueryOptions());
  const roots = featuresQuery.data?.data;
  const types = CUSTOMER_TYPES.filter(type => roots?.[type.id] === true);
  const selected = types.find(type => type.id === selection);

  if (featuresQuery.isLoading)
    return <StepLayout><LoadingBlock /></StepLayout>;

  if (types.length === 0) {
    return (
      <StepLayout footer={(
        <DialogFooter
          onBack={onBack}
          backMuted
          {...(featuresQuery.isError
            ? {
                continueLabel: "Retry",
                continueArrow: false,
                continueLoading: featuresQuery.isFetching,
                continueLoadingLabel: "Checking…",
                onContinue: () => void featuresQuery.refetch(),
              }
            : {})}
        />
      )}
      >
        <StepHeading
          title="Sign-ups are closed right now"
          description="We're not taking new applications at the moment. Please check back soon."
        />
      </StepLayout>
    );
  }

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
        description="Select the option that matches how you operate. Owner Operator / Individual accounts are limited to 10 vehicles. Choose Enterprise Customer if you run more than 10."
      />
      {types.length < CUSTOMER_TYPES.length && (
        <Notice
          tone="info"
          className="mt-6"
        >
          {types[0].title}
          {" "}
          is the only account type open for sign-up right now.
        </Notice>
      )}
      <div className="mt-[30px] grid gap-[9px] sm:grid-cols-2">
        {types.map(type => (
          <ApplicantTypeCard
            key={type.id}
            title={type.title}
            description={type.description}
            illustration={type.illustration}
            illustrationWidth={type.illustrationWidth}
            illustrationHeight={type.illustrationHeight}
            illustrationClassName={type.illustrationClassName}
            selected={selection === type.id}
            onSelect={() => setSelection(type.id)}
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
    </StepLayout>
  );
}
