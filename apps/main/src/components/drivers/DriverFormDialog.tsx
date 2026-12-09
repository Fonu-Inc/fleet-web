import type {
  DriverCommunicationPreference, DriverStatus,
} from "@truckmoov/api/fleet";
import { zodResolver } from "@hookform/resolvers/zod";
import { toDateParam } from "@truckmoov/app-core/utils/time-utils";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/shadcn/button";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import {
  Form, FormControl, FormField, FormItem, FormLabel, FormMessage,
} from "@/components/shadcn/form";
import { Input } from "@/components/shadcn/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/shadcn/select";

const driverSchema = z.object({
  firstName: z.string().min(
    2,
    "First name required",
  ).max(50),
  lastName: z.string().min(
    2,
    "Last name required",
  ).max(50),
  phone: z.string().min(
    10,
    "Phone must be at least 10 digits",
  ).max(20),
  email: z.string().email("Invalid email").optional().or(z.literal("")),
  licenseNumber: z.string().min(
    5,
    "License number required",
  ).max(50),
  licenseExpiry: z.string().min(
    1,
    "License expiry date required",
  ),
  status: z.enum([
    "active",
    "available",
    "offline",
    "suspended",
    "inactive",
  ]),
  communicationPreference: z.enum([
    "whatsapp",
    "sms",
    "email",
    "voice",
  ]),
});

export type DriverFormData = z.infer<typeof driverSchema>;

type DriverFormDriver = {
  name: string;
  phone: string;
  email?: string | null;
  licenseNumber: string;
  licenseExpiry?: string | Date | null;
  status?: DriverStatus;
  communicationPreference?: DriverCommunicationPreference;
};

type DriverFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  driver?: DriverFormDriver | null;
  onSubmit: (data: DriverFormData) => boolean | Promise<boolean>;
  isSubmitting?: boolean;
};

export function DriverFormDialog({
  open, onOpenChange, driver, onSubmit, isSubmitting,
}: DriverFormDialogProps) {
  const isEditing = !!driver;

  const form = useForm<DriverFormData>({
    resolver: zodResolver(driverSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      phone: "",
      email: "",
      licenseNumber: "",
      licenseExpiry: "",
      status: "available",
      communicationPreference: "whatsapp",
    },
  });

  useEffect(
    () => {
      if (driver) {
        const nameParts = driver.name.trim().split(/\s+/);
        const firstName = nameParts[0] || "";
        const lastName = nameParts.slice(1).join(" ") || "";

        form.reset({
          firstName,
          lastName,
          phone: driver.phone,
          email: driver.email || "",
          licenseNumber: driver.licenseNumber,
          licenseExpiry: toDateParam(driver.licenseExpiry),
          status: driver.status ?? "available",
          communicationPreference: driver.communicationPreference ?? "whatsapp",
        });
      }
      else {
        form.reset({
          firstName: "",
          lastName: "",
          phone: "",
          email: "",
          licenseNumber: "",
          licenseExpiry: "",
          status: "available",
          communicationPreference: "whatsapp",
        });
      }
    },
    [
      driver,
      form,
    ],
  );

  const handleSubmit = async (data: DriverFormData) => {
    if (await onSubmit(data)) {
      onOpenChange(false);
      form.reset();
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
    >
      <DialogContent className="sm:max-w-[500px] bg-card border-border">
        <DialogHeader>
          <DialogTitle>{isEditing ? "Edit Driver" : "Add New Driver"}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(handleSubmit)}
            className="space-y-4"
          >
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="firstName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>First Name</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="John"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="lastName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Last Name</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Doe"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Phone Number</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="+234 801 234 5678"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email (Optional)</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="driver@email.com"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="licenseNumber"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>License Number</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="DL123456789"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="licenseExpiry"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>License Expiry</FormLabel>
                    <FormControl>
                      <Input
                        type="date"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="status"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Status</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      value={field.value}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select status" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="active">Active (On Job)</SelectItem>
                        <SelectItem value="available">Available</SelectItem>
                        <SelectItem value="offline">Offline</SelectItem>
                        <SelectItem value="suspended">Suspended</SelectItem>
                        <SelectItem value="inactive">Inactive</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="communicationPreference"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Communication</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      value={field.value}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select channel" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="whatsapp">WhatsApp</SelectItem>
                        <SelectItem value="sms">SMS</SelectItem>
                        <SelectItem value="email">Email</SelectItem>
                        <SelectItem value="voice">Voice Call</SelectItem>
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
                variant="gradient"
                loading={isSubmitting}
                disabled={isSubmitting}
              >
                {isEditing ? "Update Driver" : "Add Driver"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
