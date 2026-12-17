import type { OnboardingVehicleDocumentType } from "@truckmoov/api/auth";
import type { ServerErrorResponse } from "@truckmoov/api/lib/types";
import type {
  PaperStatus,
  VehiclePaperErrors,
  VehiclePaperFiles,
} from "@truckmoov/app-core/apply/vehiclePapers";
import type {
  DeviceRequestValues,
  VehicleValues,
} from "@/features/apply/utils/applySchemas";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  deviceUseCaseOptions,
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
import { DeviceStockModelSelects } from "@truckmoov/reusables/components/devices-stock-model-selects";
import {
  useEffect,
  useRef,
  useState,
} from "react";
import { useForm } from "react-hook-form";

import { Button } from "@/components/shadcn/button";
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
import { Textarea } from "@/components/shadcn/textarea";
import { VehiclePaperField } from "@/features/apply/components/ui/VehiclePaperField";
import {
  checkFile,
  deviceRequestSchema,
  SERVER_VEHICLE_FIELD,
  vehicleSchema,
} from "@/features/apply/utils/applySchemas";
import { cn } from "@/lib/utils";
import { EVEN_WITH_FIELD_ERRORS } from "@/lib/zodChecks";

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

export const ADD_VEHICLE_FORM_ID = "apply-add-vehicle-form";

/** `onSubmit` resolves to this when the vehicle check refused a paper and the applicant stays to correct it. */
export const KEEP_VEHICLE_MODAL_OPEN = "keep-open";

/** Add a vehicle, or edit one when `initial` is set. Server field errors land on their input. */
export function VehicleModal({
  open,
  initial,
  fieldErrors,
  refusedPapers,
  paperStatuses,
  onOpenChange,
  onSubmit,
}: {
  open: boolean;
  initial?: VehicleValues | null;
  /** Details the vehicle check found a paper contradicts. */
  fieldErrors?: Partial<Record<keyof VehicleValues, string>> | null;
  /** Papers the check refused, with why. */
  refusedPapers?: VehiclePaperErrors | null;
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

  useEffect(
    () => {
      if (open) {
        form.reset(initial ?? EMPTY_VEHICLE);
        setFormError(null);
        setPapers({});
        setPaperErrors(refusedPapers ?? {});
      }
    },
    [
      open,
      initial,
      refusedPapers,
      form,
    ],
  );

  useEffect(
    () => {
      if (!open || !fieldErrors)
        return;
      for (const [
        name,
        message,
      ] of Object.entries(fieldErrors)) {
        if (message) {
          form.setError(
            name as keyof VehicleValues,
            { message },
          );
        }
      }
    },
    [
      open,
      fieldErrors,
      form,
    ],
  );

  const purchaseType = form.watch("purchaseType");
  const chassisNumber = form.watch("chassisNumber");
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

  async function handleSubmit(values: VehicleValues) {
    if (!initial && !hasAllPapers(papers))
      return;
    setSaving(true);
    setFormError(null);
    try {
      const result = await onSubmit(
        values,
        papers,
      );
      if (result !== KEEP_VEHICLE_MODAL_OPEN)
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

  const textField = (
    name: keyof VehicleValues,
    label: string,
    placeholder: string,
    {
      required = false, suffix, inputMode, maxLength, hint,
    }: {
      required?: boolean;
      suffix?: string;
      inputMode?: "numeric" | "decimal";
      maxLength?: number;
      hint?: string;
    } = {},
  ) => (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem className="space-y-1.5">
          <FormLabel
            className="text-sm"
            required={required}
          >
            {label}
          </FormLabel>
          <div className="relative">
            <FormControl>
              <Input
                placeholder={placeholder}
                inputMode={inputMode}
                maxLength={maxLength}
                className={cn(suffix && "pr-12")}
                {...field}
              />
            </FormControl>
            {suffix && (
              <span className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-sm text-muted-foreground">
                {suffix}
              </span>
            )}
          </div>
          {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
          <FormMessage />
        </FormItem>
      )}
    />
  );

  return (
    <Dialog
      open={open}
      onOpenChange={next => !saving && onOpenChange(next)}
    >
      <DialogContent className="sm:max-w-[640px] max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{initial ? "Edit Vehicle" : "Add Vehicle"}</DialogTitle>
          <DialogDescription>
            {initial
              ? "Update the vehicle's details. Choose a file only to replace that paper."
              : "Enter the details of the vehicle you want to onboard."}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form
            id={ADD_VEHICLE_FORM_ID}
            className="grid gap-4 sm:grid-cols-2"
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
              "e.g. LAG-123-AB",
              {
                required: true, maxLength: 20,
              },
            )}

            <FormField
              control={form.control}
              name="vehicleType"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel
                    className="text-sm"
                    required
                  >
                    Vehicle Type
                  </FormLabel>
                  <Select
                    value={field.value || undefined}
                    onValueChange={field.onChange}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select type" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {VEHICLE_TYPE_OPTIONS.map(value => (
                        <SelectItem
                          key={value}
                          value={value}
                        >
                          {VEHICLE_TYPE_LABELS[value]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {textField(
              "make",
              "Vehicle Make",
              "e.g. Toyota",
              { required: true },
            )}
            {textField(
              "model",
              "Vehicle Model",
              "e.g. Hilux",
              { required: true },
            )}
            {textField(
              "chassisNumber",
              "VIN (Chassis Number)",
              "e.g. 2T2ZK1BA1AC032049",
              {
                maxLength: 17, hint: "On your vehicle licence",
              },
            )}
            {textField(
              "year",
              "Vehicle Year",
              "e.g. 2021",
              {
                inputMode: "numeric", maxLength: 4,
              },
            )}
            {textField(
              "engineNumber",
              "Engine Number",
              "e.g. 2GD-1234567",
            )}
            {textField(
              "color",
              "Vehicle Color",
              "e.g. White",
            )}
            {textField(
              "odometer",
              "Odometer Reading",
              "e.g. 84500",
              {
                suffix: "km", inputMode: "numeric",
              },
            )}

            <FormField
              control={form.control}
              name="purchaseType"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel className="text-sm">Type of Purchase</FormLabel>
                  <Select
                    value={field.value || undefined}
                    onValueChange={field.onChange}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select purchase type" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {Object.entries(PURCHASE_TYPE_LABELS).map(([
                        value,
                        label,
                      ]) => (
                        <SelectItem
                          key={value}
                          value={value}
                        >
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {purchaseType === "other" && textField(
              "otherPurchaseType",
              "Specify Purchase Type",
              "e.g. Company pool vehicle",
              { required: true },
            )}

            <div className="space-y-2 sm:col-span-2">
              <div>
                <Label className="text-sm">Vehicle Papers</Label>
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

        {formError && <p className="text-sm text-destructive">{formError}</p>}

        <DialogFooter>
          <Button
            variant="outline"
            disabled={saving}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form={ADD_VEHICLE_FORM_ID}
            loading={saving}
          >
            {initial ? "Save Changes" : "Add Vehicle"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const EMPTY_DEVICE_REQUEST: DeviceRequestValues = {
  deviceModelId: "",
  quantity: 1,
  useCase: "",
  notes: "",
};

export const REQUEST_DEVICES_FORM_ID = "apply-request-devices-form";

/**
 * Devices are fitted one per vehicle, so a request can never take the total past the
 * vehicles added (TRU-FE-12). `maxQuantity` stops it early; the server enforces it too.
 */
export function RequestDevicesModal({
  open,
  initial,
  maxQuantity,
  onOpenChange,
  onSubmit,
}: {
  open: boolean;
  /** Set to edit an existing request ("Edit Device Request"). */
  initial?: DeviceRequestValues | null;
  maxQuantity: number;
  onOpenChange: (open: boolean) => void;
  /** Returns false when the customer cancels the stock confirmation. */
  onSubmit: (values: DeviceRequestValues) => Promise<boolean>;
}) {
  const form = useForm<DeviceRequestValues>({
    resolver: zodResolver(deviceRequestSchema.refine(
      values => values.quantity <= maxQuantity,
      {
        message: `You can request at most ${maxQuantity} more device${maxQuantity === 1 ? "" : "s"}, one per vehicle.`,
        path: ["quantity"],
        ...EVEN_WITH_FIELD_ERRORS,
      },
    )),
    mode: "onTouched",
    defaultValues: EMPTY_DEVICE_REQUEST,
  });
  const [
    saving,
    setSaving,
  ] = useState(false);

  useEffect(
    () => {
      if (open)
        form.reset(initial ?? EMPTY_DEVICE_REQUEST);
    },
    [
      open,
      initial,
      form,
    ],
  );

  async function handleSubmit(values: DeviceRequestValues) {
    setSaving(true);
    try {
      form.clearErrors();
      if (await onSubmit(values))
        onOpenChange(false);
    }
    catch (error) {
      const err = error as ServerErrorResponse;
      const field = err.field === "useCase" || err.field === "notes" ? err.field : "quantity";
      form.setError(
        field,
        { message: err.message || "The request couldn't be saved." },
      );
    }
    finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={next => !saving && onOpenChange(next)}
    >
      <DialogContent className="sm:max-w-[560px] max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{initial ? "Edit Device Request" : "Request Devices"}</DialogTitle>
          <DialogDescription>
            {initial
              ? "Update the details of this device request."
              : "Request tracking devices to be supplied by FleetPro."}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form
            id={REQUEST_DEVICES_FORM_ID}
            className="space-y-4"
            onSubmit={form.handleSubmit(handleSubmit)}
          >
            <FormField
              control={form.control}
              name="deviceModelId"
              render={({ field }) => (
                <FormItem>
                  <DeviceStockModelSelects
                    key={open ? "open" : "closed"}
                    value={field.value}
                    disabled={saving}
                    onChange={model => field.onChange(model?.id ?? "")}
                  />
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="quantity"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel
                    className="text-sm"
                    required
                  >
                    Number of Devices
                  </FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      min={1}
                      max={maxQuantity}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="useCase"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel
                    className="text-sm"
                    required
                  >
                    Use Case
                  </FormLabel>
                  <Select
                    name={field.name}
                    value={field.value}
                    onValueChange={field.onChange}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select use case" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {deviceUseCaseOptions(initial?.useCase).map(option => (
                        <SelectItem
                          key={option}
                          value={option}
                        >
                          {option}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel className="text-sm">Notes (Optional)</FormLabel>
                  <FormControl>
                    <Textarea
                      rows={2}
                      placeholder="Optional"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </form>
        </Form>

        <DialogFooter>
          <Button
            variant="outline"
            disabled={saving}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form={REQUEST_DEVICES_FORM_ID}
            loading={saving}
          >
            {initial ? "Save Changes" : "Submit Device Request"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
