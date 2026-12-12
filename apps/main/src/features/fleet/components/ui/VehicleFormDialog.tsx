import type { VehicleFormValues } from "@/features/fleet/utils/vehicleForm";
import { zodResolver } from "@hookform/resolvers/zod";
import { useCapacityUnits } from "@truckmoov/api/fleet";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn/select";
import { parseEngineCc } from "@/features/fleet/utils/vehicleForm";

// Server rejects capacity above these per unit (TRU-FE-2 § 4) — mirror them so the error is inline.
const CAPACITY_MAX = {
  tons: 100,
  kg: 100000,
  lb: 220000,
  m3: 200,
  pallets: 100,
} as const;

function optionalWholeNumber(min: number, max: number, message: string) {
  return z.string().refine(
    v => v.trim() === "" || (Number.isInteger(Number(v)) && Number(v) >= min && Number(v) <= max),
    message,
  );
}

const vehicleSchema = z.object({
  requireYear: z.boolean(),
  plateNumber: z.string().min(
    1,
    "Plate number is required",
  ).max(
    20,
    "Plate number too long",
  ),
  vin: z.string().min(
    17,
    "VIN must be 17 characters",
  ).max(
    17,
    "VIN must be 17 characters",
  ),
  registrationNumber: z.string().min(
    1,
    "Registration number is required",
  ).max(
    20,
    "Registration too long",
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
  type: z.enum([
    "truck",
    "van",
    "trailer",
  ]),
  capacity: z.string().refine(
    v => v.trim() === "" || Number(v) >= 0,
    "Capacity must be positive",
  ),
  capacityUnit: z.enum([
    "kg",
    "lb",
    "tons",
    "m3",
    "pallets",
  ]),
  engineNumber: z.string().max(
    50,
    "Engine number too long",
  ),
  color: z.string().max(
    40,
    "Colour too long",
  ),
  engineCapacityCc: z.string().refine(
    (v) => {
      const cc = parseEngineCc(v);
      return cc === null || (Number.isInteger(cc) && cc >= 1 && cc <= 50000);
    },
    "Enter cc (e.g. 2800) or litres (e.g. 2.8L), up to 50,000 cc",
  ),
  purchaseType: z.enum([
    "new",
    "used",
    "",
  ]),
}).superRefine((v, ctx) => {
  if (v.requireYear && v.year.trim() === "") {
    ctx.addIssue({
      code: "custom", path: ["year"], message: "Year is required",
    });
  }
  const max = CAPACITY_MAX[v.capacityUnit];
  if (v.capacity.trim() !== "" && Number(v.capacity) > max) {
    ctx.addIssue({
      code: "custom",
      path: ["capacity"],
      message: `Max ${max.toLocaleString()} ${v.capacityUnit}`,
    });
  }
});

// ponytail: server-truthful fallback if /capacity-units hasn't loaded yet
const FALLBACK_UNITS: {
  value: "kg" | "lb" | "tons" | "m3" | "pallets"; label: string;
}[] = [
  {
    value: "kg", label: "Kilograms (kg)",
  },
  {
    value: "lb", label: "Pounds (lb)",
  },
  {
    value: "tons", label: "Tons",
  },
  {
    value: "m3", label: "Cubic metres (m³)",
  },
  {
    value: "pallets", label: "Pallets",
  },
];

function emptyForm(unit: VehicleFormValues["capacityUnit"]): VehicleFormValues {
  return {
    requireYear: true,
    plateNumber: "",
    vin: "",
    registrationNumber: "",
    make: "",
    model: "",
    year: "",
    type: "truck",
    capacity: "",
    capacityUnit: unit,
    engineNumber: "",
    color: "",
    engineCapacityCc: "",
    purchaseType: "",
  };
}

type VehicleFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: VehicleFormValues) => void;
  vehicle?: VehicleFormValues | null;
  title: string;
  isSubmitting?: boolean;
};

export function VehicleFormDialog({
  open,
  onOpenChange,
  onSubmit,
  vehicle,
  title,
  isSubmitting = false,
}: VehicleFormDialogProps) {
  const { data: capacityUnitsResp } = useCapacityUnits();
  const defaultUnit = capacityUnitsResp?.data?.default ?? "tons";
  const form = useForm<VehicleFormValues>({
    resolver: zodResolver(vehicleSchema),
    defaultValues: emptyForm("tons"),
  });

  useEffect(
    () => {
      form.reset(vehicle ?? emptyForm(defaultUnit));
    },
    [
      vehicle,
      form,
      open,
      defaultUnit,
    ],
  );

  const handleSubmit = (data: VehicleFormValues) => {
    onSubmit(data);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
    >
      <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {vehicle ? "Update the vehicle details below." : "Fill in the vehicle details to add to your fleet."}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(handleSubmit)}
            className="space-y-4"
          >
            <div className="grid gap-4 md:grid-cols-2">
              <FormField
                control={form.control}
                name="plateNumber"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Plate Number</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g. LAG-123-XY"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="registrationNumber"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Registration Number</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g. RC-0001234"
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
              name="vin"
              render={({ field }) => (
                <FormItem>
                  <FormLabel required>VIN</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="e.g. JTEBU5JR9A5012345"
                      maxLength={17}
                      {...field}
                    />
                  </FormControl>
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
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid gap-4 md:grid-cols-4">
              <FormField
                control={form.control}
                name="year"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required={!vehicle}>Year</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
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
                      value={field.value}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select type" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="truck">Truck</SelectItem>
                        <SelectItem value="van">Van</SelectItem>
                        <SelectItem value="trailer">Trailer</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="capacity"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Capacity</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        placeholder="e.g. 40"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="capacityUnit"
                render={({ field }) => {
                  const units = capacityUnitsResp?.data?.units ?? FALLBACK_UNITS;
                  return (
                    <FormItem>
                      <FormLabel>Unit</FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        value={field.value}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Unit" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {units.map(u => (
                            <SelectItem
                              key={u.value}
                              value={u.value}
                            >
                              {u.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  );
                }}
              />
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
                    <FormLabel>Color</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g. White"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <FormField
                control={form.control}
                name="engineCapacityCc"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Engine Capacity</FormLabel>
                    <div className="relative">
                      <FormControl>
                        <Input
                          inputMode="decimal"
                          placeholder="e.g. 11946"
                          className="pr-12"
                          {...field}
                        />
                      </FormControl>
                      <span className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-sm text-muted-foreground">
                        cc
                      </span>
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="purchaseType"
                render={({ field }) => (
                  <FormItem>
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
            </div>

            <div className="flex justify-end gap-3 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                loading={isSubmitting}
              >
                {vehicle ? "Save Changes" : "Add Vehicle"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
