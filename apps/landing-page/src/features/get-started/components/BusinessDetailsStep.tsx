"use client";

import type { ApplicantCustomerType } from "@truckmoov/app-core/apply/applyTypes";
import type { UseFormReturn } from "react-hook-form";
import type { BusinessDetailsValues } from "@/features/get-started/schemas/applySchemas";
import {
  Envelope, FileText,
} from "@phosphor-icons/react/dist/ssr";
import { CITIES_BY_STATE } from "@truckmoov/api/auth";
import { townsFor } from "@truckmoov/app-core/address/nigeriaTowns";
import {
  indemnityNameMatches,
  indemnitySignerFor,
} from "@truckmoov/app-core/apply/companyName";
import { useState } from "react";
import { useWatch } from "react-hook-form";
import { AddressField } from "@/features/get-started/components/AddressField";
import { DialogFooter } from "@/features/get-started/components/DialogFooter";
import { IndemnityDialog } from "@/features/get-started/components/IndemnityDialog";
import {
  InfoRow,
  Notice,
  SectionHeading,
  StepHeading,
  StepLayout,
} from "@/features/get-started/components/StepParts";
import { SubDialog } from "@/features/get-started/components/SubDialog";
import { SubscriptionPlanSection } from "@/features/get-started/components/SubscriptionPlanSection";
import { TelecomMasterSection } from "@/features/get-started/components/TelecomMasterSection";
import { TownCombobox } from "@/features/get-started/components/TownCombobox";
import { useEmailAvailability } from "@/features/get-started/hooks/useEmailAvailability";
import {
  NIGERIAN_STATES,
  toContactFullName,
} from "@/features/get-started/schemas/applySchemas";
import { useApplyDraftStore } from "@/features/get-started/stores/applyDraftStore";
import {
  CARD_CLASS,
  FIELD_CLASS,
  LABEL_CLASS,
  PRIMARY_BUTTON_CLASS,
  SECONDARY_BUTTON_CLASS,
} from "@/features/get-started/utils/getStartedContent";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/components/shadcn/form";
import { Input } from "@/shared/components/shadcn/input";
import { cn } from "@/shared/utils";
import { SIGN_IN_URL } from "@/shared/utils/routes";

const FORM_ID = "apply-business-details-form";
const THIRD_CLASS = "col-span-6 gap-1.5 sm:col-span-2";
const HALF_CLASS = "col-span-6 gap-1.5 sm:col-span-3";

type TextFieldName = Exclude<keyof BusinessDetailsValues, "identificationType" | "addressVerification">;

/**
 * Customer details, the M2M licence plan and the indemnity signature (main app:
 * BusinessDetailsStep). The plan and indemnity are checked here, outside zod, because the
 * server has no field for them on the details body. A signature drawn before the
 * application exists is uploaded right after it is saved (see GetStartedDialog).
 */
export function BusinessDetailsStep({
  form,
  customerType,
  submitting,
  submittingLabel,
  indemnitySigned: signedOnServer,
  indemnityNotice,
  saveError,
  applicationId,
  emailConflict = 0,
  onSubmit,
  onBack,
}: {
  form: UseFormReturn<BusinessDetailsValues>;
  customerType: ApplicantCustomerType;
  submitting: boolean;
  /** What is being saved right now, shown on the Continue button. */
  submittingLabel?: string;
  /** Whether the server already holds a signature for the current agreement. */
  indemnitySigned: boolean;
  /** Set when the agreement changed since the applicant signed. */
  indemnityNotice?: string | null;
  /** Error from the last save that belongs to no single field. */
  saveError?: string | null;
  /** Lets the email check ignore the application being edited. */
  applicationId?: string | null;
  /** Bumped when the save answers 409 for the email — opens the existing-account dialog. */
  emailConflict?: number;
  onSubmit: (values: BusinessDetailsValues) => void;
  onBack: () => void;
}) {
  const emailTaken = useEmailAvailability(
    form,
    applicationId,
  );
  const isEnterprise = customerType === "enterprise";
  const licence = useApplyDraftStore(state => state.licence);
  const setLicence = useApplyDraftStore(state => state.setLicence);
  const pendingSignature = useApplyDraftStore(state => state.pendingSignature);
  const setPendingSignature = useApplyDraftStore(state => state.setPendingSignature);
  const indemnitySigned = signedOnServer || Boolean(pendingSignature);
  const [
    indemnityOpen,
    setIndemnityOpen,
  ] = useState(false);
  const [
    existingAccountOpen,
    setExistingAccountOpen,
  ] = useState(false);
  // The save answered 409 for the email: a count above the last one dismissed shows the
  // same dialog (derived, so coming back to this step doesn't reopen an old conflict).
  const [
    dismissedConflict,
    setDismissedConflict,
  ] = useState(emailConflict);
  const accountDialogOpen = existingAccountOpen || emailConflict > dismissedConflict;
  const [
    sectionError,
    setSectionError,
  ] = useState<string | null>(null);

  function setAccountDialogOpen(open: boolean) {
    setExistingAccountOpen(open);
    if (!open)
      setDismissedConflict(emailConflict);
  }

  function handleValid(values: BusinessDetailsValues) {
    // A taken company email opens the design's "You already have a FleetPro account" dialog.
    if (emailTaken) {
      setExistingAccountOpen(true);
      return;
    }
    if (!indemnitySigned) {
      setSectionError("Review and electronically sign the indemnity form.");
      return;
    }
    if (!licence.indemnityAccepted) {
      setSectionError("Confirm that you have reviewed the indemnity form.");
      return;
    }
    // A signature not yet uploaded is checked against the name being saved with it.
    if (pendingSignature && !indemnityNameMatches(
      pendingSignature.name,
      indemnitySignerFor(
        customerType,
        {
          organizationName: values.organizationName,
          contactFullName: toContactFullName(
            values,
            customerType,
          ),
        },
      ),
    )) {
      setSectionError(isEnterprise
        ? "The name on your indemnity signature no longer matches your company name. Sign the form again."
        : "The name on your indemnity signature no longer matches your full name. Sign the form again.");
      return;
    }
    setSectionError(null);
    onSubmit(values);
  }

  const textField = (name: TextFieldName, label: string, options: {
    placeholder?: string;
    type?: string;
    wide?: boolean;
    optional?: boolean;
    className?: string;
  } = {}) => (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem className={options.className ?? cn(
          "col-span-2 gap-1.5",
          !options.wide && "sm:col-span-1",
        )}
        >
          <FormLabel
            className={LABEL_CLASS}
            required={!options.optional}
          >
            {label}
          </FormLabel>
          <FormControl>
            <Input
              type={options.type ?? "text"}
              placeholder={options.placeholder}
              className={FIELD_CLASS}
              {...field}
            />
          </FormControl>
          <FormMessage className="text-xs" />
        </FormItem>
      )}
    />
  );

  // useWatch, not form.watch: React Compiler memoises form.watch() on `form`,
  // which froze the State at "" and left City disabled.
  const selectedState = useWatch({
    control: form.control,
    name: "state",
  });
  const [
    organizationName,
    contactName,
    firstName,
    middleName,
    lastName,
  ] = useWatch({
    control: form.control,
    name: [
      "organizationName",
      "contactName",
      "firstName",
      "middleName",
      "lastName",
    ],
  });
  const signer = indemnitySignerFor(
    customerType,
    {
      organizationName,
      contactFullName: toContactFullName(
        {
          contactName,
          firstName,
          middleName,
          lastName,
        },
        customerType,
      ),
    },
  );
  const businessEmail = useWatch({
    control: form.control,
    name: "businessEmail",
  });
  const selectedLga = useWatch({
    control: form.control,
    name: "lga",
  });
  const lgas = CITIES_BY_STATE[selectedState] ?? [];

  const townField = (label: string, options: readonly string[], ready: boolean, waitingPlaceholder: string, className = "col-span-2 gap-1.5 sm:col-span-1") => (
    <FormField
      control={form.control}
      name="city"
      render={({
        field, fieldState,
      }) => (
        <FormItem className={className}>
          <FormLabel
            className={LABEL_CLASS}
            required
          >
            {label}
          </FormLabel>
          <FormControl>
            <TownCombobox
              label={label}
              value={field.value ?? ""}
              onChange={field.onChange}
              onBlur={field.onBlur}
              options={options}
              disabled={!ready}
              invalid={Boolean(fieldState.error)}
              placeholder={ready ? "Search or type your town" : waitingPlaceholder}
            />
          </FormControl>
          <FormMessage className="text-xs" />
        </FormItem>
      )}
    />
  );

  const selectField = (name: "state" | "lga", label: string, options: readonly string[], placeholder: string, className = "col-span-2 gap-1.5 sm:col-span-1") => (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem className={className}>
          <FormLabel
            className={LABEL_CLASS}
            required
          >
            {label}
          </FormLabel>
          <FormControl>
            <select
              aria-label={label}
              value={field.value ?? ""}
              disabled={name === "lga" && !selectedState}
              onBlur={field.onBlur}
              onChange={(event) => {
                field.onChange(event.target.value);
                // An LGA belongs to one state and a listed town to one LGA: a change clears what hangs off it.
                if (name === "state") {
                  form.setValue(
                    "lga",
                    "",
                  );
                }
                form.setValue(
                  "city",
                  "",
                );
              }}
              className={cn(
                FIELD_CLASS,
                !field.value && "text-faint-foreground",
              )}
            >
              <option value="">{placeholder}</option>
              {options.map(option => (
                <option
                  key={option}
                  value={option}
                  className="text-heading"
                >
                  {option}
                </option>
              ))}
            </select>
          </FormControl>
          <FormMessage className="text-xs" />
        </FormItem>
      )}
    />
  );

  return (
    <StepLayout
      footer={(
        <DialogFooter
          onBack={onBack}
          form={FORM_ID}
          continueLabel="Continue"
          continueArrow={false}
          continueLoading={submitting}
          continueLoadingLabel={submittingLabel}
        />
      )}
    >
      <StepHeading
        title="Customer Details"
        description="Complete your customer information, select a subscription plan, and review the indemnity form."
      />

      <Form {...form}>
        <form
          id={FORM_ID}
          className="mt-[34px] space-y-[34px]"
          onSubmit={form.handleSubmit(handleValid)}
        >
          {isEnterprise
            ? (
                <section>
                  <SectionHeading
                    title="Business Details"
                    description="Provide the primary details for this application."
                  />
                  <div className="grid grid-cols-2 gap-x-[15px] gap-y-[19px]">
                    {textField(
                      "organizationName",
                      "Company Name",
                      { placeholder: "Enter company name" },
                    )}
                    {textField(
                      "businessEmail",
                      "Company Email Address",
                      {
                        type: "email",
                        placeholder: "operations@company.com",
                      },
                    )}
                    {textField(
                      "phoneNumber",
                      "Company Phone Number",
                      {
                        type: "tel",
                        placeholder: "+234 901 234 5678",
                      },
                    )}
                    {textField(
                      "contactName",
                      "Contact Person’s Full Name",
                      { placeholder: "Adaeze Okonkwo" },
                    )}
                    <AddressField
                      label="Company Address"
                      placeholder="Search your company address"
                      className="col-span-2"
                    />
                    {selectField(
                      "state",
                      "State",
                      NIGERIAN_STATES,
                      "Select state",
                    )}
                    {selectField(
                      "lga",
                      "LGA",
                      lgas,
                      selectedState ? "Select LGA" : "Select a state first",
                    )}
                    {townField(
                      "City/Town",
                      townsFor(
                        selectedState,
                        selectedLga,
                      ),
                      Boolean(selectedLga),
                      "Select an LGA first",
                    )}
                  </div>
                </section>
              )
            : (
                <section className="border-b-[0.5px] border-border pb-[34px]">
                  <SectionHeading
                    title="Personal Details"
                    description="Provide the primary details for this application."
                  />
                  <div className="grid grid-cols-6 gap-x-[15px] gap-y-[19px]">
                    {textField(
                      "firstName",
                      "First Name",
                      {
                        placeholder: "John",
                        className: THIRD_CLASS,
                      },
                    )}
                    {textField(
                      "middleName",
                      "Middle Name (Optional)",
                      {
                        placeholder: "Chukwuma",
                        optional: true,
                        className: THIRD_CLASS,
                      },
                    )}
                    {textField(
                      "lastName",
                      "Last Name",
                      {
                        placeholder: "Adeyemi",
                        className: THIRD_CLASS,
                      },
                    )}
                    {textField(
                      "businessEmail",
                      "Email Address",
                      {
                        type: "email",
                        placeholder: "you@example.com",
                        className: HALF_CLASS,
                      },
                    )}
                    {textField(
                      "phoneNumber",
                      "Phone Number",
                      {
                        type: "tel",
                        placeholder: "+234 901 234 5678",
                        className: HALF_CLASS,
                      },
                    )}
                    <AddressField
                      label="Address"
                      placeholder="123 Apapa-Oshodi Expressway"
                      className="col-span-6"
                    />
                    {selectField(
                      "state",
                      "State",
                      NIGERIAN_STATES,
                      "Select state",
                      HALF_CLASS,
                    )}
                    {townField(
                      "City",
                      townsFor(selectedState),
                      Boolean(selectedState),
                      "Select a state first",
                      HALF_CLASS,
                    )}
                  </div>
                </section>
              )}

          {isEnterprise && <TelecomMasterSection form={form} />}

          <SubscriptionPlanSection
            cycle={licence.billingCycle ?? "monthly"}
            onCycleChange={billingCycle => setLicence({ billingCycle })}
            planCode={licence.licensePlan}
            onPlanChange={licensePlan => setLicence({ licensePlan })}
          />

          <section>
            <SectionHeading
              title="Indemnity Agreement"
              description="Please review the indemnity form before completing your application."
            />
            <div className={cn(
              CARD_CLASS,
              "flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between",
            )}
            >
              <div className="flex items-center gap-3">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-brand-tint">
                  <FileText className="size-5 text-brand-deep" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-heading">FleetPro Indemnity Form</p>
                  <p className="text-xs text-muted-foreground">
                    {signedOnServer
                      ? "Electronically signed"
                      : pendingSignature
                        ? "Signed, saved with your details when you continue"
                        : "Review and sign electronically"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className={SECONDARY_BUTTON_CLASS}
                onClick={() => setIndemnityOpen(true)}
              >
                {indemnitySigned ? "Review Signature" : "View & Sign Form"}
              </button>
            </div>
            <InfoRow className="mt-3 text-xs text-muted-foreground">
              Review and electronically sign the form here. No separate upload is required.
            </InfoRow>

            <label className={cn(
              "mt-4 flex items-start gap-3 rounded-[15px] border-[0.5px] border-border p-4 text-sm leading-5 text-heading",
              indemnitySigned ? "cursor-pointer" : "cursor-not-allowed opacity-70",
            )}
            >
              <input
                type="checkbox"
                className="mt-0.5 size-4 shrink-0 accent-brand-deep"
                checked={licence.indemnityAccepted}
                disabled={!indemnitySigned}
                onChange={(event) => {
                  setLicence({ indemnityAccepted: event.target.checked });
                  setSectionError(null);
                }}
              />
              <span>
                {indemnitySigned
                  ? "I confirm that I have reviewed the indemnity form and agree to its terms."
                  : "Sign the indemnity form before confirming your agreement."}
                <span
                  aria-hidden="true"
                  className="ml-0.5 text-destructive"
                >
                  *
                </span>
              </span>
            </label>
          </section>

          {indemnityNotice && !pendingSignature && <Notice>{indemnityNotice}</Notice>}
          {(sectionError || saveError) && <Notice>{sectionError ?? saveError}</Notice>}
        </form>
      </Form>

      <IndemnityDialog
        open={indemnityOpen}
        onOpenChange={setIndemnityOpen}
        initialName={licence.indemnitySignatureName}
        signer={signer}
        notice={indemnityNotice}
        onSigned={({
          method,
          name,
          image,
          version,
        }) => {
          setPendingSignature({
            method,
            name,
            image,
            version,
          });
          // Re-signing clears the confirmation, matching the main app.
          setLicence({
            indemnitySignatureName: name,
            indemnityAccepted: false,
          });
          setSectionError(null);
        }}
      />

      <SubDialog
        open={accountDialogOpen}
        onOpenChange={setAccountDialogOpen}
        title="You already have a FleetPro account"
        description={`An account already exists for ${businessEmail}. We have emailed you the details of your existing account so you can sign in instead of applying again.`}
        footer={(
          <>
            <button
              type="button"
              className={SECONDARY_BUTTON_CLASS}
              onClick={() => setAccountDialogOpen(false)}
            >
              Use a different email
            </button>
            <button
              type="button"
              className={PRIMARY_BUTTON_CLASS}
              onClick={() => window.location.assign(SIGN_IN_URL)}
            >
              Go to sign in
            </button>
          </>
        )}
      >
        <span className="flex size-12 items-center justify-center rounded-full bg-brand-tint">
          <Envelope className="size-6 text-brand-deep" />
        </span>
      </SubDialog>

    </StepLayout>
  );
}
