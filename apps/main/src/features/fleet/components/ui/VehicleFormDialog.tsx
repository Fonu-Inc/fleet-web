import type { OnboardingVehicleDocumentType } from "@truckmoov/api/auth";
import type {
  VehiclePaperErrors,
  VehiclePaperFiles,
} from "@truckmoov/app-core/apply/vehiclePapers";
import type { Resolver } from "react-hook-form";
import type { VehicleFormValues } from "@/features/fleet/utils/vehicleForm";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  useUploadVehiclePaper,
  useVehiclePapers,
} from "@truckmoov/api/auth/vehicle-papers";
import {
  VEHICLE_TYPE_LABELS,
  VEHICLE_TYPE_OPTIONS,
  yearFromVin,
} from "@truckmoov/app-core/apply/applyTypes";
import {
  fleetPaperStatus,
  hasAllPapers,
  missingPaperErrors,
  VEHICLE_PAPERS,
} from "@truckmoov/app-core/apply/vehiclePapers";
import {
  useEffect,
  useRef,
  useState,
} from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/shadcn/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import { VehiclePaperField } from "@/features/apply/components/ui/VehiclePaperField";
import { useIsOwnerOperatorAccount } from "@/features/auth/hooks/useOrganizationType";
import { carriesGoods } from "@/features/fleet/utils/vehicleForm";

const MAX_TONS = 100;

function optionalWholeNumber(min: number, max: number, message: string) {
  return z.string().refine(
    v => v.trim() === "" || (Number.isInteger(Number(v)) && Number(v) >= min && Number(v) <= max),
    message,
  );
}

const vehicleSchema = z.object({
  plateNumber: z.string().trim().min(
    1,
    "Plate / registration number is required",
  ).max(
    20,
    "Plate / registration number too long",
  ),
  vin: z.string().min(
    17,
    "VIN must be 17 characters",
  ).max(
    17,
    "VIN must be 17 characters",
  ),
  make: z.string().min(
    1,
    "Make is required",
  ).max(
    50,
    "Make too long",
  ),
  model: z.string().min(
    1,
    "Model is required",
  ).max(
    50,
    "Model too long",
  ),
  year: optionalWholeNumber(
    1990,
    new Date().getFullYear() + 1,
    `Year must be between 1990 and ${new Date().getFullYear() + 1}`,
  ),
  type: z.string().min(
    1,
    "Select a vehicle type",
  ),
  capacity: z.string().refine(
    v => v.trim() === "" || (Number(v) >= 0 && Number(v) <= MAX_TONS),
    `Capacity must be between 0 and ${MAX_TONS} tons`,
  ),
  engineNumber: z.string().max(
    50,
    "Engine number too long",
  ),
  color: z.string().max(
    40,
    "Colour too long",
  ),
  purchaseType: z.enum([
    "new",
    "used",
    "",
  ]),
});

const EMPTY_FORM: VehicleFormValues = {
  plateNumber: "",
  vin: "",
  make: "",
  model: "",
  year: "",
  type: "",
  capacity: "",
  engineNumber: "",
  color: "",
  purchaseType: "",
};

type VehicleFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Creates the vehicle, or updates it when `vehicleId` is set; resolves to the vehicle's id. */
  onSubmit: (data: VehicleFormValues, vehicleId: string | null) => Promise<string>;
  vehicle?: VehicleFormValues | null;
  vehicleId?: string | null;
  title: string;
  isSubmitting?: boolean;
};

export function VehicleFormDialog({
  open,
  onOpenChange,
  onSubmit,
  vehicle,
  vehicleId = null,
  title,
  isSubmitting = false,
}: VehicleFormDialogProps) {
  const individual = useIsOwnerOperatorAccount();
  const form = useForm<VehicleFormValues>({
    resolver: zodResolver(vehicleSchema) as Resolver<VehicleFormValues>,
    defaultValues: EMPTY_FORM,
  });
  // Set once an add has created the vehicle, so a failed paper is fixed on that vehicle, not a second one.
  const [
    savedId,
    setSavedId,
  ] = useState<string | null>(vehicleId);
  const [
    papers,
    setPapers,
  ] = useState<VehiclePaperFiles>({});
  const [
    paperErrors,
    setPaperErrors,
  ] = useState<VehiclePaperErrors>({});
  const [
    uploading,
    setUploading,
  ] = useState(false);
  const autoYearRef = useRef("");
  const upload = useUploadVehiclePaper();
  const standing = useVehiclePapers(open ? savedId : null);

  const initialRef = useRef(vehicle);
  initialRef.current = vehicle;

  useEffect(
    () => {
      if (!open)
        return;
      form.reset(initialRef.current ?? EMPTY_FORM);
      setSavedId(vehicleId);
      setPapers({});
      setPaperErrors({});
      autoYearRef.current = "";
    },
    [
      vehicleId,
      form,
      open,
    ],
  );

  const vin = form.watch("vin");
  useEffect(
    () => {
      const year = yearFromVin(vin ?? "");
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
      vin,
      form,
    ],
  );

  const type = form.watch("type");
  const editing = Boolean(savedId);
  const busy = isSubmitting || uploading;

  function pickPaper(paper: OnboardingVehicleDocumentType, file: File | null) {
    setPapers(current => ({
      ...current,
      [paper]: file ?? undefined,
    }));
    setPaperErrors(({
      [paper]: _cleared, ...rest
    }) => rest);
  }

  const handleSubmit = async (data: VehicleFormValues) => {
    if (!editing && !hasAllPapers(papers))
      return;
    let id: string;
    try {
      id = await onSubmit(
        data,
        savedId,
      );
    }
    catch {
      return;
    }
    setSavedId(id);
    const chosen = VEHICLE_PAPERS.filter(paper => papers[paper.type]);
    if (chosen.length === 0) {
      onOpenChange(false);
      return;
    }
    setUploading(true);
    const errors: VehiclePaperErrors = {};
    let review = false;
    for (const paper of chosen) {
      try {
        const result = await upload.mutateAsync({
          vehicleId: id,
          documentType: paper.type,
          file: papers[paper.type]!,
        });
        if (result.check.outcome === "failed")
          errors[paper.type] = result.check.message;
        else
          review ||= result.check.outcome === "review";
        pickPaper(
          paper.type,
          null,
        );
      }
      catch (error) {
        errors[paper.type] = error instanceof Error ? error.message : "The paper couldn't be uploaded.";
      }
    }
    setUploading(false);
    setPaperErrors(errors);
    if (Object.keys(errors).length) {
      toast.error(
        editing ? "Some papers didn't pass" : "Vehicle added, but some papers didn't pass",
        { description: "Correct the details or upload the paper again. The vehicle can't be used for device requests until every paper clears." },
      );
      return;
    }
    if (review)
      toast.info("Our team is checking a paper. The vehicle can be used for device requests once it's verified.");
    onOpenChange(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={next => !busy && onOpenChange(next)}
    >
      <DialogContent className="sm:max-w-[560px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editing && !vehicleId ? "Fix Vehicle Papers" : title}</DialogTitle>
          <DialogDescription>
            {editing ? "Update the vehicle details below. Choose a file only to replace that paper." : individual ? "Fill in the vehicle details and upload its papers to add it to your vehicles." : "Fill in the vehicle details and upload its papers to add it to your fleet."}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form
            onSubmit={(event) => {
              if (!editing && !hasAllPapers(papers)) {
                setPaperErrors(errors => ({
                  ...missingPaperErrors(papers),
                  ...errors,
                }));
              }
              return form.handleSubmit(handleSubmit)(event);
            }}
            className="space-y-4"
          >
            <FormField
              control={form.control}
              name="plateNumber"
              render={({ field }) => (
                <FormItem>
                  <FormLabel required>Plate / Registration Number</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="e.g. LAG-123-XY"
                      maxLength={20}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="vin"
              render={({ field }) => (
                <FormItem>
                  <FormLabel required>VIN (Chassis Number)</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="e.g. 2T2ZK1BA1AC032049"
                      maxLength={17}
                      autoComplete="off"
                      {...field}
                    />
                  </FormControl>
                  <p className="text-xs text-muted-foreground">On your vehicle licence</p>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid gap-4 md:grid-cols-2">
              <FormField
                control={form.control}
                name="make"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Make</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g. Mercedes-Benz"
                        autoComplete="off"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="model"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Model</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g. Actros"
                        autoComplete="off"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <FormField
                control={form.control}
                name="year"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Year</FormLabel>
                    <FormControl>
                      <Input
                        inputMode="numeric"
                        maxLength={4}
                        placeholder="e.g. 2024"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Type</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      value={field.value || undefined}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select type" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {VEHICLE_TYPE_OPTIONS.map(option => (
                          <SelectItem
                            key={option}
                            value={option}
                          >
                            {VEHICLE_TYPE_LABELS[option]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {carriesGoods(type) && (
                <FormField
                  control={form.control}
                  name="capacity"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Capacity (tons)</FormLabel>
                      <FormControl>
                        <Input
                          inputMode="decimal"
                          placeholder="e.g. 40"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <FormField
                control={form.control}
                name="engineNumber"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Engine No</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g. OM501LA-123456"
                        autoComplete="off"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="color"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Colour</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g. White"
                        autoComplete="off"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="purchaseType"
              render={({ field }) => (
                <FormItem className="md:w-1/2 md:pr-2">
                  <FormLabel>Type of Purchase</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    value={field.value || undefined}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="new">New</SelectItem>
                      <SelectItem value="used">Used</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="space-y-2">
              <div>
                <Label className="text-sm">Vehicle Papers</Label>
                <p className="text-xs text-muted-foreground">
                  {editing
                    ? "Each paper is checked against the details above. Leave one alone to keep the file already uploaded."
                    : "All three are required. Each is checked against the details above before the vehicle can be used for device requests."}
                </p>
              </div>
              {VEHICLE_PAPERS.map((paper) => {
                const filed = standing.data?.papers.find(entry => entry.documentType === paper.type);
                return (
                  <VehiclePaperField
                    key={paper.type}
                    paper={paper}
                    file={papers[paper.type]}
                    status={fleetPaperStatus(filed?.status)}
                    required={!editing}
                    error={paperErrors[paper.type] ?? (filed && filed.status !== "passed" && filed.status !== "verified" ? filed.message : null)}
                    disabled={busy}
                    onPick={file => pickPaper(
                      paper.type,
                      file,
                    )}
                    onRemove={() => pickPaper(
                      paper.type,
                      null,
                    )}
                  />
                );
              })}
            </div>

            <div className="flex justify-end gap-3 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={busy}
              >
                {editing && !vehicleId ? "Close" : "Cancel"}
              </Button>
              <Button
                type="submit"
                loading={busy}
              >
                {editing ? "Save Changes" : "Add Vehicle"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
