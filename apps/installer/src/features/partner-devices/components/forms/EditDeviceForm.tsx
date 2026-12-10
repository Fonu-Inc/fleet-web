import type { AssignedDevice } from "@/features/partner-devices/utils/assignedDevices";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";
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
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/shadcn/select";
import { usePartnerStore } from "@/shared/stores/partnerStore";

const PROTOCOLS = [
  {
    value: "tcp",
    label: "TCP",
  },
  {
    value: "http",
    label: "HTTP",
  },
  {
    value: "mqtt",
    label: "MQTT",
  },
  {
    value: "udp",
    label: "UDP",
  },
] as const;

// An assigned device only offers the three operational states.
const STATUSES = [
  {
    value: "active",
    label: "Active",
  },
  {
    value: "inactive",
    label: "Inactive",
  },
  {
    value: "suspended",
    label: "Suspended",
  },
] as const;

const editDeviceSchema = z.object({
  imei: z.string()
    .min(
      15,
      "IMEI must be 15 digits",
    )
    .max(
      15,
      "IMEI must be 15 digits",
    )
    .regex(
      /^\d+$/,
      "IMEI must contain only digits",
    ),
  manufacturer: z.string().min(
    1,
    "Manufacturer is required",
  ).max(50),
  model: z.string().min(
    1,
    "Model is required",
  ).max(50),
  firmwareVersion: z.string().max(50).optional(),
  protocol: z.enum([
    "tcp",
    "http",
    "mqtt",
    "udp",
  ]),
  status: z.enum([
    "active",
    "inactive",
    "suspended",
  ]),
});

type EditDeviceValues = z.infer<typeof editDeviceSchema>;

export const EDIT_DEVICE_FORM_ID = "partner-edit-device-form";

const EMPTY: EditDeviceValues = {
  imei: "",
  manufacturer: "",
  model: "",
  firmwareVersion: "",
  protocol: "http",
  status: "active",
};

/** Assigned Devices → Edit Details. The partner API has no route for this yet, so Save Changes is disabled. */
export function EditDeviceForm({
  device, manufacturers, models, onClose,
}: {
  /** The device being edited; null closes the dialog. */
  device: AssignedDevice | null;
  manufacturers: string[];
  models: string[];
  onClose: () => void;
}) {
  const editDevice = usePartnerStore(s => s.editDevice);
  const form = useForm<EditDeviceValues>({
    resolver: zodResolver(editDeviceSchema),
    defaultValues: EMPTY,
  });

  useEffect(
    () => {
      form.reset(device
        ? {
            imei: device.imei,
            manufacturer: device.manufacturer,
            model: device.model,
            firmwareVersion: device.firmwareVersion,
            protocol: (PROTOCOLS.some(p => p.value === device.protocol) ? device.protocol : "http") as EditDeviceValues["protocol"],
            // A failed device has no edit action; it never reaches this form.
            status: device.state === "failed" ? "inactive" : device.state,
          }
        : EMPTY);
    },
    [
      device,
      form,
    ],
  );

  async function onSubmit(values: EditDeviceValues) {
    if (!device)
      return;
    const result = await editDevice(
      device.key,
      values,
    );
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success("Device details saved");
    onClose();
  }

  return (
    <Dialog
      open={!!device}
      onOpenChange={open => !open && onClose()}
    >
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Edit Device Details</DialogTitle>
          <DialogDescription>
            Update the device record for
            {" "}
            {device?.manufacturer}
            {" "}
            {device?.model}
            .
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            id={EDIT_DEVICE_FORM_ID}
            onSubmit={form.handleSubmit(onSubmit)}
            className="space-y-4"
          >
            <FormField
              control={form.control}
              name="imei"
              render={({ field }) => (
                <FormItem>
                  <FormLabel required>IMEI Number</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="359779090012345"
                      maxLength={15}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="manufacturer"
              render={({ field }) => (
                <FormItem>
                  <FormLabel required>Manufacturer</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    value={field.value}
                  >
                    <FormControl>
                      <SelectTrigger><SelectValue placeholder="Select manufacturer" /></SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {manufacturers.map(m => (
                        <SelectItem
                          key={m}
                          value={m}
                        >
                          {m}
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
              name="model"
              render={({ field }) => (
                <FormItem>
                  <FormLabel required>Model</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    value={field.value}
                  >
                    <FormControl>
                      <SelectTrigger><SelectValue placeholder="Select model" /></SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {[
                        ...new Set([
                          ...models,
                          field.value,
                        ].filter(Boolean)),
                      ].map(m => (
                        <SelectItem
                          key={m}
                          value={m}
                        >
                          {m}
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
              name="firmwareVersion"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Firmware Version</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="e.g. 1.0.0"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="protocol"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Protocol</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      value={field.value}
                    >
                      <FormControl>
                        <SelectTrigger><SelectValue placeholder="Select protocol" /></SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {PROTOCOLS.map(p => (
                          <SelectItem
                            key={p.value}
                            value={p.value}
                          >
                            {p.label}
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
                name="status"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Status</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      value={field.value}
                    >
                      <FormControl>
                        <SelectTrigger><SelectValue placeholder="Select status" /></SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {STATUSES.map(s => (
                          <SelectItem
                            key={s.value}
                            value={s.value}
                          >
                            {s.label}
                          </SelectItem>
                        ))}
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
                onClick={onClose}
              >
                Cancel
              </Button>
              {/* ponytail: needs an endpoint to update an assigned device (PATCH /auth/installer/partner/units/:imei) */}
              <Button
                type="submit"
                form={EDIT_DEVICE_FORM_ID}
                disabled
              >
                Save Changes
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
