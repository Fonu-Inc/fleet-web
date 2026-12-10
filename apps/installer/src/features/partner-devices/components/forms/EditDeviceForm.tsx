import type { PartnerDevice } from "@truckmoov/api/auth/device-partner";
import { zodResolver } from "@hookform/resolvers/zod";
import { useUpdatePartnerDevice } from "@truckmoov/api/auth/device-partner";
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
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/shadcn/form";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/shadcn/select";
import { DEVICE_STATE_LABEL } from "@/features/partner-devices/utils/assignedDevices";

const PROTOCOLS = [
  {
    value: "tcp",
    label: "TCP",
  },
  {
    value: "udp",
    label: "UDP",
  },
] as const;

const editDeviceSchema = z.object({
  firmwareVersion: z.string().trim().max(50),
  protocol: z.enum([
    "tcp",
    "udp",
  ]),
});

type EditDeviceValues = z.infer<typeof editDeviceSchema>;

export const EDIT_DEVICE_FORM_ID = "partner-edit-device-form";

const EMPTY: EditDeviceValues = {
  firmwareVersion: "",
  protocol: "tcp",
};

function ReadOnly({
  label, value, hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <Input
        value={value}
        disabled
        readOnly
      />
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** Assigned Devices → Edit Details: firmware version and protocol. IMEI, model and status are fixed here. */
export function EditDeviceForm({
  device, onClose,
}: {
  /** The device being edited; null closes the dialog. */
  device: PartnerDevice | null;
  onClose: () => void;
}) {
  const update = useUpdatePartnerDevice();
  const form = useForm<EditDeviceValues>({
    resolver: zodResolver(editDeviceSchema),
    defaultValues: EMPTY,
  });

  useEffect(
    () => {
      form.reset(device
        ? {
            firmwareVersion: device.firmwareVersion ?? "",
            protocol: device.protocol === "udp" ? "udp" : "tcp",
          }
        : EMPTY);
    },
    [
      device,
      form,
    ],
  );

  function onSubmit(values: EditDeviceValues) {
    if (!device)
      return;
    update.mutate(
      {
        imei: device.imei,
        data: {
          firmwareVersion: values.firmwareVersion || null,
          protocol: values.protocol,
        },
      },
      {
        onSuccess: () => {
          toast.success("Device details saved");
          onClose();
        },
        onError: error => toast.error(error.message),
      },
    );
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
            {device?.model.manufacturer}
            {" "}
            {device?.model.model}
            .
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            id={EDIT_DEVICE_FORM_ID}
            onSubmit={form.handleSubmit(onSubmit)}
            className="space-y-4"
          >
            <ReadOnly
              label="IMEI Number"
              value={device?.imei ?? ""}
            />
            <div className="grid grid-cols-2 gap-4">
              <ReadOnly
                label="Manufacturer"
                value={device?.model.manufacturer ?? ""}
              />
              <ReadOnly
                label="Model"
                value={device?.model.model ?? ""}
              />
            </div>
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
                    <FormDescription>How the device sends data to the platform.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <ReadOnly
                label="Status"
                value={device ? DEVICE_STATE_LABEL[device.status] : ""}
                hint="Suspend or reactivate from the row menu."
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
              <Button
                type="submit"
                form={EDIT_DEVICE_FORM_ID}
                disabled={update.isPending}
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
