"use client";

import type { OnboardingVehicleDocumentType } from "@truckmoov/api/auth";
import type { ServerErrorResponse } from "@truckmoov/api/lib/types";
import type {
  PaperStatus,
  VehiclePaperErrors,
  VehiclePaperFiles,
} from "@truckmoov/app-core/apply/vehiclePapers";
import type { VehicleValues } from "@/features/get-started/schemas/applySchemas";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  PURCHASE_TYPE_LABELS,
  VEHICLE_TYPE_LABELS,
  VEHICLE_TYPE_OPTIONS,
  yearFromVin,
} from "@truckmoov/app-core/apply/applyTypes";
import {
  hasAllPapers,
  missingPaperErrors,
  PAPER_ERROR_FIELD,
  VEHICLE_PAPERS,
} from "@truckmoov/app-core/apply/vehiclePapers";
import {
  useEffect,
  useRef,
  useState,
} from "react";
import {
  useForm,
  useWatch,
} from "react-hook-form";
import { Notice } from "@/features/get-started/components/StepParts";
import { SubDialog } from "@/features/get-started/components/SubDialog";
import { VehiclePaperField } from "@/features/get-started/components/VehiclePaperField";
import {
  checkFile,
  SERVER_VEHICLE_FIELD,
  vehicleSchema,
} from "@/features/get-started/schemas/applySchemas";
import {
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

const EMPTY_VEHICLE: VehicleValues = {
  registrationNumber: "",
  vehicleType: "",
  make: "",
  model: "",
  year: "",
  engineNumber: "",
  chassisNumber: "",
  color: "",
  odometer: "",
  purchaseType: "",
  otherPurchaseType: "",
};

const FORM_ID = "apply-vehicle-form";

const TYPE_OPTIONS = Object.fromEntries(VEHICLE_TYPE_OPTIONS.map(type => [
  type,
  VEHICLE_TYPE_LABELS[type],
]));

type TextName = Exclude<keyof VehicleValues, "vehicleType" | "purchaseType">;
type SelectName = "vehicleType" | "purchaseType";

/** Add a vehicle, or edit one when `initial` is set (main app: VehicleModal). Server field errors land on their input. */
export function VehicleModal({
  open,
  initial,
  paperStatuses,
  onOpenChange,
  onSubmit,
}: {
  open: boolean;
  initial?: VehicleValues | null;
  /** On edit: the check on each paper already filed. */
  paperStatuses?: Partial<Record<OnboardingVehicleDocumentType, PaperStatus | null>>;
  onOpenChange: (open: boolean) => void;
  /** All three papers when adding; on edit only the ones being replaced. Rejects with the server error on failure. */
  onSubmit: (values: VehicleValues, papers: VehiclePaperFiles) => Promise<unknown>;
}) {
  const form = useForm<VehicleValues>({
    resolver: zodResolver(vehicleSchema),
    mode: "onTouched",
    defaultValues: EMPTY_VEHICLE,
  });
  const [
    saving,
    setSaving,
  ] = useState(false);
  const [
    formError,
    setFormError,
  ] = useState<string | null>(null);
  const [
    papers,
    setPapers,
  ] = useState<VehiclePaperFiles>({});
  const [
    paperErrors,
    setPaperErrors,
  ] = useState<VehiclePaperErrors>({});
  const purchaseType = useWatch({
    control: form.control,
    name: "purchaseType",
  });
  const chassisNumber = useWatch({
    control: form.control,
    name: "chassisNumber",
  });
  const autoYearRef = useRef("");
  useEffect(
    () => {
      const year = yearFromVin(chassisNumber ?? "");
      const current = form.getValues("year");
      if (year && (!current || current === autoYearRef.current)) {
        autoYearRef.current = String(year);
        form.setValue(
          "year",
          String(year),
          { shouldValidate: true },
        );
      }
    },
    [
      chassisNumber,
      form,
    ],
  );

  useEffect(
    () => {
      if (!open)
        return;
      form.reset(initial ?? EMPTY_VEHICLE);
      setFormError(null);
      setPapers({});
      setPaperErrors({});
    },
    [
      open,
      initial,
      form,
    ],
  );

  function pickPaper(type: OnboardingVehicleDocumentType, file: File | null) {
    const problem = file ? checkFile(file) : null;
    setPaperErrors(errors => ({
      ...errors,
      [type]: problem ?? undefined,
    }));
    setPapers(current => ({
      ...current,
      [type]: problem ? undefined : file ?? undefined,
    }));
  }

  async function handleSubmit(values: VehicleValues) {
    if (!initial && !hasAllPapers(papers))
      return;
    setSaving(true);
    setFormError(null);
    try {
      await onSubmit(
        values,
        papers,
      );
      onOpenChange(false);
    }
    catch (error) {
      const err = error as ServerErrorResponse;
      const paper = err.field ? PAPER_ERROR_FIELD[err.field] : undefined;
      if (paper) {
        setPaperErrors({ [paper]: err.message });
        return;
      }
      const field = err.field ? SERVER_VEHICLE_FIELD[err.field] : undefined;
      // A 409 "<registration> has already been added" belongs on the registration input.
      const target = field ?? (err.statusCode === 409 && /already been added/i.test(err.message) ? "registrationNumber" : undefined);
      if (target) {
        form.setError(
          target,
          { message: err.message },
        );
      }
      else {
        setFormError(err.message || "The vehicle couldn't be saved.");
      }
    }
    finally {
      setSaving(false);
    }
  }

  const textField = (name: TextName, label: string, placeholder?: string, required = false, hint?: string) => (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem className="gap-1.5">
          <FormLabel
            className={LABEL_CLASS}
            required={required}
          >
            {label}
          </FormLabel>
          <FormControl>
            <Input
              placeholder={placeholder}
              className={FIELD_CLASS}
              {...field}
            />
          </FormControl>
          {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
          <FormMessage className="text-xs" />
        </FormItem>
      )}
    />
  );

  const selectField = (name: SelectName, label: string, placeholder: string, options: Record<string, string>, required = false) => (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem className="gap-1.5">
          <FormLabel
            className={LABEL_CLASS}
            required={required}
          >
            {label}
          </FormLabel>
          <FormControl>
            <select
              {...field}
              value={field.value ?? ""}
              className={cn(
                FIELD_CLASS,
                !field.value && "text-faint-foreground",
              )}
            >
              <option value="">{placeholder}</option>
              {Object.entries(options).map(([
                value,
                text,
              ]) => (
                <option
                  key={value}
                  value={value}
                  className="text-heading"
                >
                  {text}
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
    <SubDialog
      open={open}
      onOpenChange={next => !saving && onOpenChange(next)}
      title={initial ? "Edit Vehicle" : "Add Vehicle"}
      description={initial
        ? "Update the vehicle's details. Choose a file only to replace that paper."
        : "Enter the details of the vehicle you want to onboard."}
      className="sm:max-w-[640px]"
      footer={(
        <>
          <button
            type="button"
            className={cn(
              SECONDARY_BUTTON_CLASS,
              "h-[45px] px-6 text-sm",
            )}
            disabled={saving}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </button>
          <button
            type="submit"
            form={FORM_ID}
            className={PRIMARY_BUTTON_CLASS}
            disabled={saving}
          >
            {saving ? "Saving…" : initial ? "Save Changes" : "Add Vehicle"}
          </button>
        </>
      )}
    >
      <Form {...form}>
        <form
          id={FORM_ID}
          className="grid gap-x-[15px] gap-y-[19px] sm:grid-cols-2"
          onSubmit={(event) => {
            if (!initial && !hasAllPapers(papers)) {
              setPaperErrors(errors => ({
                ...missingPaperErrors(papers),
                ...errors,
              }));
            }
            return form.handleSubmit(handleSubmit)(event);
          }}
        >
          {textField(
            "registrationNumber",
            "Plate / Registration Number",
            "LAG-123-ABC",
            true,
          )}
          {selectField(
            "vehicleType",
            "Vehicle Type",
            "Select type",
            TYPE_OPTIONS,
            true,
          )}
          {textField(
            "make",
            "Vehicle Make",
            "Toyota",
            true,
          )}
          {textField(
            "model",
            "Vehicle Model",
            "Hilux",
            true,
          )}
          {textField(
            "chassisNumber",
            "VIN (Chassis Number)",
            "2T2ZK1BA1AC032049",
            false,
            "On your vehicle licence",
          )}
          {textField(
            "year",
            "Vehicle Year",
            "2021",
          )}
          {textField(
            "engineNumber",
            "Engine Number",
            "ENG-000123",
          )}
          {textField(
            "color",
            "Vehicle Color",
            "White",
          )}
          {textField(
            "odometer",
            "Odometer Reading",
            "84,500 km",
          )}
          {selectField(
            "purchaseType",
            "Type of Purchase",
            "Select purchase type",
            PURCHASE_TYPE_LABELS,
          )}
          {purchaseType === "other" && textField(
            "otherPurchaseType",
            "Specify Purchase Type",
            "e.g. Company pool vehicle",
            true,
          )}

          <div className="space-y-2 sm:col-span-2">
            <div>
              <p className={LABEL_CLASS}>Vehicle Papers</p>
              <p className="text-xs text-muted-foreground">
                {initial
                  ? "Each paper is checked against the details above. Leave one alone to keep the file already uploaded."
                  : "All three are required. Each is checked against the details above."}
              </p>
            </div>
            {VEHICLE_PAPERS.map(paper => (
              <VehiclePaperField
                key={paper.type}
                paper={paper}
                file={papers[paper.type]}
                status={paperStatuses?.[paper.type]}
                required={!initial}
                error={paperErrors[paper.type]}
                disabled={saving}
                onPick={file => pickPaper(
                  paper.type,
                  file,
                )}
                onRemove={() => pickPaper(
                  paper.type,
                  null,
                )}
              />
            ))}
          </div>
        </form>
      </Form>
      {formError && <Notice className="mt-4">{formError}</Notice>}
    </SubDialog>
  );
}
