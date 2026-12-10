import { zodResolver } from "@hookform/resolvers/zod";
import { useInviteDevicePartner } from "@truckmoov/api/auth/device-partner";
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

export function InviteDevicePartnerForm({
  onDone, onPendingChange,
}: {
  onDone: () => void;
  onPendingChange?: (pending: boolean) => void;
}) {
  const invite = useInviteDevicePartner();
  const form = useForm<InviteValues>({
    resolver: zodResolver(inviteSchema),
    defaultValues: DEFAULTS,
  });

  const onSubmit = (values: InviteValues) => {
    onPendingChange?.(true);
    invite.mutate(
      {
        fullName: values.contact, companyName: values.company, email: values.email, phoneNumber: values.phone,
      },
      {
        onSuccess: () => {
          toast.success("Invitation sent.");
          form.reset(DEFAULTS);
          onDone();
        },
        onError: error => toast.error(error.message),
        onSettled: () => onPendingChange?.(false),
      },
    );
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
                  <Input {...field} />
                </FormControl>
                {name === "email" && <FormDescription className="text-xs">The invitation link will be sent to this email address.</FormDescription>}
                <FormMessage />
              </FormItem>
            )}
          />
        ))}
      </form>
    </Form>
  );
}
