import { zodResolver } from "@hookform/resolvers/zod";
import { useChangePassword } from "@truckmoov/api/auth";
import { PasswordFieldControl } from "@truckmoov/reusables/components/app/PasswordFieldControl";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";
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
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/shadcn/form";
import {
  confirmPasswordSchema, newPasswordSchema, passwordMismatch,
} from "@/features/auth/utils/schemas";

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(
      1,
      "Enter your current password.",
    ),
    newPassword: newPasswordSchema,
    confirmPassword: confirmPasswordSchema,
  })
  .refine(
    values => values.newPassword === values.confirmPassword,
    passwordMismatch,
  );

type ChangePasswordValues = z.infer<typeof changePasswordSchema>;

export const CHANGE_PASSWORD_FORM_ID = "change-password-form";

const FIELDS = [
  {
    name: "currentPassword", label: "Current password", placeholder: "Your current password", autoComplete: "current-password",
  },
  {
    name: "newPassword", label: "New password", placeholder: "At least 8 characters", autoComplete: "new-password",
  },
  {
    name: "confirmPassword", label: "Confirm new password", placeholder: "Repeat your new password", autoComplete: "new-password",
  },
] as const;

/** Settings → Account & Security. The server signs out every other device and returns a new session, which the hook stores. */
export function ChangePasswordDialog({
  open, onClose,
}: {
  open: boolean; onClose: () => void;
}) {
  const change = useChangePassword();
  const form = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: "", newPassword: "", confirmPassword: "",
    },
  });

  function close() {
    form.reset();
    onClose();
  }

  function onSubmit({
    currentPassword, newPassword,
  }: ChangePasswordValues) {
    change.mutate(
      {
        data: {
          currentPassword, newPassword,
        },
      },
      {
        onSuccess: () => {
          toast.success(
            "Password changed",
            { description: "You've been signed out on your other devices." },
          );
          close();
        },
        onError: (error) => {
          if (error.field === "currentPassword" || error.field === "newPassword") {
            form.setError(
              error.field,
              { message: error.message },
            );
            return;
          }
          toast.error(error.message);
        },
      },
    );
  }

  return (
    <Dialog
      open={open}
      onOpenChange={next => !next && !change.isPending && close()}
    >
      <DialogContent className="max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle>Change password</DialogTitle>
          <DialogDescription>You'll stay signed in here. Your other devices will be signed out.</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            id={CHANGE_PASSWORD_FORM_ID}
            onSubmit={form.handleSubmit(onSubmit)}
            className="space-y-4"
          >
            {FIELDS.map(({
              name, label, placeholder, autoComplete,
            }) => (
              <FormField
                key={name}
                control={form.control}
                name={name}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>{label}</FormLabel>
                    <PasswordFieldControl
                      placeholder={placeholder}
                      autoComplete={autoComplete}
                      value={field.value}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      name={field.name}
                      inputRef={field.ref}
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />
            ))}
          </form>
        </Form>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={close}
            disabled={change.isPending}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form={CHANGE_PASSWORD_FORM_ID}
            loading={change.isPending}
          >
            Change password
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
