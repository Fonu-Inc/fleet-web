import type { DevicePartner } from "@truckmoov/api/auth/device-partner";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  useInviteDevicePartner, useUpdateDevicePartner,
} from "@truckmoov/api/auth/device-partner";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";
import {
  Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage,
} from "@/components/shadcn/form";
import { Input } from "@/components/shadcn/input";

/** The design's rules (fleetflow `NTr`): every field required, a valid email, at least 10 phone digits. */
const inviteSchema = z.object({
  contact: z.string().trim().min(
    1,
    "Enter the full name.",
  ),
  company: z.string().trim().min(
    1,
    "Enter the company name.",
  ),
  email: z.string().trim().email("Enter a valid email address."),
  phone: z.string().trim().refine(
    v => v.replace(
      /\D/g,
      "",
    ).length >= 10,
    "Enter a valid phone number.",
  ),
});

type InviteValues = z.infer<typeof inviteSchema>;

const DEFAULTS: InviteValues = {
  contact: "", company: "", email: "", phone: "",
};

const FIELDS: {
  name: keyof InviteValues; label: string;
}[] = [
  {
    name: "contact", label: "Full Name",
  },
  {
    name: "company", label: "Company Name",
  },
  {
    name: "email", label: "Email Address",
  },
  {
    name: "phone", label: "Phone Number",
  },
];

export const INVITE_DEVICE_PARTNER_FORM_ID = "invite-device-partner-form";

/** Invites a partner, or edits `partner` when given. The email is its sign-in identity, so it locks once the invite is accepted. */
export function InviteDevicePartnerForm({
  partner, onDone, onPendingChange,
}: {
  partner?: DevicePartner;
  onDone: () => void;
  onPendingChange?: (pending: boolean) => void;
}) {
  const invite = useInviteDevicePartner();
  const update = useUpdateDevicePartner();
  const form = useForm<InviteValues>({
    resolver: zodResolver(inviteSchema),
    defaultValues: partner
      ? {
          contact: partner.contactName, company: partner.companyName, email: partner.email, phone: partner.phoneNumber,
        }
      : DEFAULTS,
  });
  const emailLocked = !!partner && partner.status !== "invited";

  const onSubmit = (values: InviteValues) => {
    onPendingChange?.(true);
    const data = {
      fullName: values.contact, companyName: values.company, email: values.email, phoneNumber: values.phone,
    };
    const callbacks = {
      onSuccess: () => {
        toast.success(partner ? (data.email === partner.email ? "Partner details saved." : "Partner details saved and a new invitation sent.") : "Invitation sent.");
        form.reset(DEFAULTS);
        onDone();
      },
      onError: (error: { message: string }) => {
        toast.error(error.message);
      },
      onSettled: () => onPendingChange?.(false),
    };
    if (partner) {
      update.mutate(
        {
          id: partner.id, data: emailLocked ? {
            ...data, email: undefined,
          } : data,
        },
        callbacks,
      );
    }
    else {
      invite.mutate(
        data,
        callbacks,
      );
    }
  };

  return (
    <Form {...form}>
      <form
        id={INVITE_DEVICE_PARTNER_FORM_ID}
        onSubmit={form.handleSubmit(onSubmit)}
        className="space-y-3"
      >
        {FIELDS.map(({
          name, label,
        }) => (
          <FormField
            key={name}
            control={form.control}
            name={name}
            render={({ field }) => (
              <FormItem className="space-y-1.5">
                <FormLabel>
                  {label}
                  {" "}
                  (Required)
                </FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    disabled={name === "email" && emailLocked}
                  />
                </FormControl>
                {name === "email" && (
                  <FormDescription className="text-xs">
                    {emailLocked
                      ? "The partner signs in with this email, so it can't be changed after the invitation is accepted."
                      : "The invitation link will be sent to this email address."}
                  </FormDescription>
                )}
                <FormMessage />
              </FormItem>
            )}
          />
        ))}
      </form>
    </Form>
  );
}
