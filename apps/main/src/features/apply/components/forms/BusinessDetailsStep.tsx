import type { ApplicantCustomerType } from "@truckmoov/app-core/apply/applyTypes";
import type { ReactNode } from "react";
import type { UseFormReturn } from "react-hook-form";
import type { BusinessDetailsValues } from "@/features/apply/utils/applySchemas";

import { CITIES_BY_STATE } from "@truckmoov/api/auth";
import { townsFor } from "@truckmoov/app-core/address/nigeriaTowns";
import {
  indemnityNameMatches,
  indemnitySignerFor,
} from "@truckmoov/app-core/apply/companyName";
import {
  ArrowLeft,
  ExternalLink,
  FileSignature,
  FileText,
  Loader2,
  Mail,
} from "lucide-react";
import {
  useEffect,
  useState,
} from "react";

import { useNavigate } from "react-router";
import { Button } from "@/components/shadcn/button";
import { Checkbox } from "@/components/shadcn/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/shadcn/form";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn/select";
import { AddressField } from "@/features/apply/components/ui/AddressField";
import { ApplicationSaveButton } from "@/features/apply/components/ui/ApplicationSaveButton";
import { IndemnityDialog } from "@/features/apply/components/ui/IndemnityDialog";
import { TelecomMasterSection } from "@/features/apply/components/ui/TelecomMasterSection";
import { TownCombobox } from "@/features/apply/components/ui/TownCombobox";
import { useApplyDraftStore } from "@/features/apply/stores/applyDraftStore";
import {
  NIGERIAN_STATES,
  toContactFullName,
} from "@/features/apply/utils/applySchemas";
import { useEmailAvailability } from "@/features/apply/utils/useEmailAvailability";
import { cn } from "@/lib/utils";
import { SubscriptionPlanCard } from "@/shared/components/ui/SubscriptionPlanCard";

export const BUSINESS_DETAILS_FORM_ID = "apply-business-details-form";

type FieldName = Exclude<keyof BusinessDetailsValues, "addressVerification">;

type BusinessDetailsStepProps = {
  form: UseFormReturn<BusinessDetailsValues>;
  customerType: ApplicantCustomerType;
  submitting: boolean;
  /** What is being saved right now, shown on the Continue button. */
  submittingLabel?: string;
  /** Whether the server already holds a signature for the current agreement. */
  indemnitySigned: boolean;
  /** Set when the agreement changed since the applicant signed, or a resumed draft lost an unsent signature. */
  indemnityNotice?: string | null;
  /** Error from the last save that belongs to no single field. */
  saveError?: string | null;
  nextLabel?: string;
  /** Lets the email check ignore the application being edited. */
  applicationId?: string | null;
  /** Bumped when the save answers 409 for the email — opens the existing-account dialog. */
  emailConflict?: number;
  onSubmit: (values: BusinessDetailsValues) => void;
  /** Back to the customer type choice. */
  onBack?: () => void;
};

/**
 * Customer Details as the design app has it: business details (state → city from the
 * Nigerian catalogue), the subscription billing cycle and the indemnity signature. The plan and
 * indemnity are checked here, outside zod; a signature made before the application exists
 * is uploaded right after the details are saved (see ApplyForAccount).
 */
export function BusinessDetailsStep({
  form,
  customerType,
  submitting,
  submittingLabel = "Saving your details…",
  indemnitySigned: signedOnServer,
  indemnityNotice,
  saveError,
  nextLabel = "Continue",
  applicationId,
  emailConflict = 0,
  onSubmit,
  onBack,
}: BusinessDetailsStepProps) {
  const navigate = useNavigate();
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
  const [
    sectionError,
    setSectionError,
  ] = useState<string | null>(null);

  // The save answered 409 for the email: show the same dialog.
  useEffect(
    () => {
      if (emailConflict)
        setExistingAccountOpen(true);
    },
    [emailConflict],
  );

  function signerOf(values: Pick<BusinessDetailsValues, "organizationName" | "contactName" | "firstName" | "middleName" | "lastName">) {
    return indemnitySignerFor(
      customerType,
      {
        organizationName: values.organizationName,
        contactFullName: toContactFullName(
          values,
          customerType,
        ),
      },
    );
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
      signerOf(values),
    )) {
      setSectionError(isEnterprise
        ? "The name on your indemnity signature no longer matches your company name. Sign the form again."
        : "The name on your indemnity signature no longer matches your full name. Sign the form again.");
      return;
    }
    setSectionError(null);
    onSubmit(values);
  }

  const field = (name: FieldName, label: string, placeholder: string, options: {
    type?: string;
    className?: string;
    optional?: boolean;
  } = {}): ReactNode => (
    <FormField
      key={name}
      control={form.control}
      name={name}
      render={({ field: input }) => (
        <FormItem className={cn(
          "space-y-1.5",
          options.className,
        )}
        >
          <FormLabel
            className="text-sm"
            required={!options.optional}
          >
            {label}
          </FormLabel>
          <FormControl>
            <Input
              type={options.type}
              placeholder={placeholder}
              {...input}
              value={input.value ?? ""}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );

  const selectedState = form.watch("state");
  const selectedLga = form.watch("lga");
  const lgas = CITIES_BY_STATE[selectedState] ?? [];

  const stateField = (
    <FormField
      key="state"
      control={form.control}
      name="state"
      render={({ field: input }) => (
        <FormItem className="space-y-1.5">
          <FormLabel
            className="text-sm"
            required
          >
            State
          </FormLabel>
          <Select
            value={input.value ?? ""}
            onValueChange={(value) => {
              input.onChange(value);
              // An LGA and a town belong to one state: changing the state clears them.
              form.setValue(
                "lga",
                "",
              );
              form.setValue(
                "city",
                "",
              );
            }}
          >
            <FormControl>
              <SelectTrigger aria-label="State">
                <SelectValue placeholder="Select state" />
              </SelectTrigger>
            </FormControl>
            <SelectContent className="max-h-72">
              {NIGERIAN_STATES.map(state => (
                <SelectItem
                  key={state}
                  value={state}
                >
                  {state}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FormMessage />
        </FormItem>
      )}
    />
  );

  const lgaField = (
    <FormField
      key="lga"
      control={form.control}
      name="lga"
      render={({ field: input }) => (
        <FormItem className="space-y-1.5">
          <FormLabel
            className="text-sm"
            required
          >
            LGA
          </FormLabel>
          <Select
            value={lgas.includes(input.value) ? input.value : ""}
            disabled={!selectedState}
            onValueChange={(value) => {
              input.onChange(value);
              form.setValue(
                "city",
                "",
              );
            }}
          >
            <FormControl>
              <SelectTrigger aria-label="Local Government Area">
                <SelectValue placeholder={selectedState ? "Select LGA" : "Select a state first"} />
              </SelectTrigger>
            </FormControl>
            <SelectContent className="max-h-72">
              {lgas.map(lga => (
                <SelectItem
                  key={lga}
                  value={lga}
                >
                  {lga}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FormMessage />
        </FormItem>
      )}
    />
  );

  const townField = (label: string, options: readonly string[], ready: boolean, waitingPlaceholder: string) => (
    <FormField
      key="city"
      control={form.control}
      name="city"
      render={({
        field: input, fieldState,
      }) => (
        <FormItem className="space-y-1.5">
          <FormLabel
            className="text-sm"
            required
          >
            {label}
          </FormLabel>
          <FormControl>
            <TownCombobox
              label={label}
              value={input.value ?? ""}
              onChange={input.onChange}
              onBlur={input.onBlur}
              options={options}
              disabled={!ready}
              invalid={Boolean(fieldState.error)}
              placeholder={ready ? "Search or type your town" : waitingPlaceholder}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-xl font-semibold text-foreground">Customer Details</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Complete your customer information, select a subscription plan, and review the indemnity form.
        </p>
      </div>

      <Form {...form}>
        <form
          id={BUSINESS_DETAILS_FORM_ID}
          className="space-y-8"
          onSubmit={form.handleSubmit(handleValid)}
        >
          {/* ─── Business Details ─────────────────────────────────────────── */}
          <section className="space-y-5 border-b border-border/60 pb-8">
            <div>
              <h3 className="text-base font-semibold text-foreground">{isEnterprise ? "Business Details" : "Personal Details"}</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Provide the primary details for this application.
              </p>
            </div>

            <div className={cn(
              "grid gap-5",
              isEnterprise ? "sm:grid-cols-2" : "sm:grid-cols-6",
            )}
            >
              {isEnterprise
                ? [
                    field(
                      "organizationName",
                      "Company Name",
                      "Enter company name",
                    ),
                    field(
                      "businessEmail",
                      "Company Email Address",
                      "operations@company.com",
                      { type: "email" },
                    ),
                    field(
                      "phoneNumber",
                      "Company Phone Number",
                      "+234 901 234 5678",
                    ),
                    field(
                      "contactName",
                      "Contact Person’s Full Name",
                      "Adaeze Okonkwo",
                    ),
                    <AddressField
                      key="streetAddress"
                      label="Company Address"
                      placeholder="Search your company address"
                      className="sm:col-span-2"
                    />,
                    stateField,
                    lgaField,
                    townField(
                      "City/Town",
                      townsFor(
                        selectedState,
                        selectedLga,
                      ),
                      Boolean(selectedLga),
                      "Select an LGA first",
                    ),
                  ]
                : [
                    field(
                      "firstName",
                      "First Name",
                      "John",
                      { className: "sm:col-span-2" },
                    ),
                    field(
                      "middleName",
                      "Middle Name (Optional)",
                      "Chukwuma",
                      {
                        optional: true,
                        className: "sm:col-span-2",
                      },
                    ),
                    field(
                      "lastName",
                      "Last Name",
                      "Adeyemi",
                      { className: "sm:col-span-2" },
                    ),
                    field(
                      "businessEmail",
                      "Email Address",
                      "you@example.com",
                      {
                        type: "email",
                        className: "sm:col-span-3",
                      },
                    ),
                    field(
                      "phoneNumber",
                      "Phone Number",
                      "+234 901 234 5678",
                      { className: "sm:col-span-3" },
                    ),
                    <AddressField
                      key="streetAddress"
                      label="Address"
                      placeholder="123 Apapa-Oshodi Expressway"
                      className="sm:col-span-6"
                    />,
                    <div
                      key="state"
                      className="sm:col-span-3"
                    >
                      {stateField}
                    </div>,
                    <div
                      key="city"
                      className="sm:col-span-3"
                    >
                      {townField(
                        "City",
                        townsFor(selectedState),
                        Boolean(selectedState),
                        "Select a state first",
                      )}
                    </div>,
                  ]}
            </div>
          </section>

          {isEnterprise && <TelecomMasterSection form={form} />}

          <SubscriptionPlanCard
            cycle={licence.billingCycle ?? "monthly"}
            onCycleChange={billingCycle => setLicence({ billingCycle })}
            planCode={licence.licensePlan}
            onPlanChange={licensePlan => setLicence({ licensePlan })}
          />

          {/* ─── Indemnity Agreement ──────────────────────────────────────── */}
          <section className="space-y-5">
            <div>
              <h3 className="text-base font-semibold text-foreground">Indemnity Agreement</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Please review the indemnity form before completing your application.
              </p>
            </div>
            <div className="flex flex-col gap-4 rounded-2xl border border-border bg-muted/30 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <FileText className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-foreground">FleetPro Indemnity Form</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {signedOnServer
                      ? "Electronically signed"
                      : pendingSignature
                        ? "Signed, saved with your details when you continue"
                        : "Review and sign electronically"}
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant={indemnitySigned ? "outline" : "default"}
                onClick={() => setIndemnityOpen(true)}
              >
                {indemnitySigned ? <FileSignature className="mr-2 h-4 w-4" /> : <ExternalLink className="mr-2 h-4 w-4" />}
                {indemnitySigned ? "Review Signature" : "View & Sign Form"}
              </Button>
            </div>
            <p className="text-sm text-muted-foreground">
              Review and electronically sign the form here. No separate upload is required.
            </p>
            <div className="flex items-start gap-3 rounded-xl border border-border bg-card p-4">
              <Checkbox
                id="indemnity-confirmation"
                checked={licence.indemnityAccepted}
                disabled={!indemnitySigned}
                onCheckedChange={(checked) => {
                  setLicence({ indemnityAccepted: checked === true });
                  setSectionError(null);
                }}
              />
              <Label
                htmlFor="indemnity-confirmation"
                className="cursor-pointer text-sm leading-5 text-foreground"
                required
              >
                {indemnitySigned
                  ? "I confirm that I have reviewed the indemnity form and agree to its terms."
                  : "Sign the indemnity form before confirming your agreement."}
              </Label>
            </div>
            {indemnityNotice && !pendingSignature && (
              <p className="text-sm text-warning">{indemnityNotice}</p>
            )}
          </section>

          {(sectionError || saveError) && (
            <p className="text-sm text-destructive">{sectionError ?? saveError}</p>
          )}

          <div className={cn(
            "flex flex-wrap items-center gap-3 border-t border-border/60 pt-6",
            onBack ? "justify-between" : "justify-end",
          )}
          >
            {onBack && (
              <Button
                type="button"
                variant="ghost"
                onClick={onBack}
                disabled={submitting}
              >
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back
              </Button>
            )}
            <ApplicationSaveButton />
            <Button
              type="submit"
              size="lg"
              className="min-w-40"
              disabled={submitting}
              aria-busy={submitting}
            >
              {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {submitting ? submittingLabel : nextLabel}
            </Button>
            <span
              role="status"
              aria-live="polite"
              className="sr-only"
            >
              {submitting ? submittingLabel : ""}
            </span>
          </div>
        </form>
      </Form>

      <IndemnityDialog
        open={indemnityOpen}
        onOpenChange={setIndemnityOpen}
        initialName={licence.indemnitySignatureName}
        signer={signerOf({
          organizationName: form.watch("organizationName"),
          contactName: form.watch("contactName"),
          firstName: form.watch("firstName"),
          middleName: form.watch("middleName"),
          lastName: form.watch("lastName"),
        })}
        notice={indemnityNotice}
        onSigned={(signature) => {
          setPendingSignature(signature);
          // Re-signing clears the confirmation, as the design does.
          setLicence({
            indemnitySignatureName: signature.name,
            indemnityAccepted: false,
          });
          setSectionError(null);
        }}
      />

      <Dialog
        open={existingAccountOpen}
        onOpenChange={setExistingAccountOpen}
      >
        <DialogContent className="sm:max-w-[480px]">
          <DialogHeader>
            <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
              <Mail className="h-6 w-6 text-primary" />
            </div>
            <DialogTitle>You already have a FleetPro account</DialogTitle>
            <DialogDescription>
              An account already exists for
              {" "}
              {form.getValues("businessEmail")}
              . We have emailed you the details of your existing account so you can sign in
              instead of applying again.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setExistingAccountOpen(false)}
            >
              Use a different email
            </Button>
            <Button onClick={() => navigate("/auth")}>Go to sign in</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
