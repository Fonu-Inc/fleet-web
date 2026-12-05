import { zodResolver } from "@hookform/resolvers/zod";
import { useLogin } from "@truckmoov/api/auth";
import { returnPathFromState } from "@truckmoov/app-core/utils/general-utils";
import { PasswordFieldControl } from "@truckmoov/reusables/components/app/PasswordFieldControl";
import {
  ArrowRight, Mail,
} from "lucide-react";
import { useForm } from "react-hook-form";
import {
  useLocation, useNavigate,
} from "react-router";
import { toast } from "sonner";
import * as z from "zod";
import { Button } from "@/components/shadcn/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/shadcn/form";
import { Input } from "@/components/shadcn/input";
import { useAuthStore } from "@/features/auth/stores/authStore";
import { emailSchema } from "@/features/auth/utils/schemas";

const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(
    1,
    "Password is required.",
  ),
});

type SignInFormValues = z.infer<typeof signInSchema>;

export const SIGN_IN_FORM_ID = "device-partner-sign-in-form";

/**
 * Posts to `/auth/login`. ponytail: the backend has no DEVICE_PARTNER role yet, so a real
 * account signs in but the role gate sends it to /not-authorized. Swap in a device partner
 * login endpoint (and its two-factor step) when the backend ships one.
 */
export function SignInForm() {
  const login = useLogin();
  const navigate = useNavigate();
  const location = useLocation();

  const form = useForm<SignInFormValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  function onSubmit(values: SignInFormValues) {
    login.mutate(
      {
        data: {
          email: values.email,
          password: values.password,
        },
      },
      {
        onSuccess: async (res) => {
          if ("twoFactorRequired" in res.data) {
            toast.error("Two-factor sign-in isn't available in the device partner portal yet.");
            return;
          }
          await useAuthStore.getState().bootstrapFromSession();
          navigate(
            returnPathFromState(location.state) ?? "/",
            { replace: true },
          );
        },
        onError: error => toast.error(error.message),
      },
    );
  }

  return (
    <Form {...form}>
      <form
        id={SIGN_IN_FORM_ID}
        onSubmit={form.handleSubmit(onSubmit)}
        className="space-y-4"
      >
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel required>Email</FormLabel>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <FormControl>
                  <Input
                    type="email"
                    placeholder="partner@company.com"
                    className="pl-10"
                    autoComplete="email"
                    {...field}
                  />
                </FormControl>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="password"
          render={({ field }) => (
            <FormItem>
              <FormLabel required>Password</FormLabel>
              <PasswordFieldControl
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

        <Button
          type="submit"
          form={SIGN_IN_FORM_ID}
          className="w-full"
          size="lg"
          loading={login.isPending}
        >
          <span className="flex items-center gap-2">
            Sign In
            <ArrowRight className="h-4 w-4" />
          </span>
        </Button>
      </form>
    </Form>
  );
}
