import { zodResolver } from "@hookform/resolvers/zod";
import {
  isTwoFactorChallenge, useMtnLogin, useSendMtnSignInCode,
} from "@truckmoov/api/auth";
import { isAccountTypeDisabled } from "@truckmoov/api/lib/http-errors";
import {
  ArrowRight, Smartphone,
} from "lucide-react";
import { useState } from "react";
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
import { MtnOtpDialog } from "@/features/auth/components/ui/MtnOtpDialog";
import { useAuthStore } from "@/features/auth/stores/authStore";
import {
  getReturnPath, resolvePostLoginPath,
} from "@/features/auth/utils/authRedirect";
import {
  nigerianMobile, normalizeMtnNumber,
} from "@/shared/utils/mtnNumber";

// The design app's messages for a real (non-demo) MTN check.
const mtnSignInSchema = z.object({
  mtnNumber: z.string().superRefine((value, ctx) => {
    const message = !value.trim()
      ? "Enter your MTN number"
      : normalizeMtnNumber(value)
        ? null
        : nigerianMobile(value)
          ? "This is not an MTN number. Sign in with your email instead."
          : "Enter a valid Nigerian mobile number, for example 0803 123 4567";
    if (message) {
      ctx.addIssue({
        code: "custom",
        message,
      });
    }
  }),
});

type MtnSignInFormValues = z.infer<typeof mtnSignInSchema>;

export const MTN_SIGN_IN_FORM_ID = "main-mtn-sign-in-form";

// The design's wait before "Send a new code"; the server's resendAfterSeconds wins when it sends one.
const RESEND_SECONDS = 30;

export function MtnSignInForm({
  onChallenge, onAccountTypeDisabled,
}: {
  onChallenge: (challengeToken: string) => void;
  onAccountTypeDisabled?: () => void;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const sendCode = useSendMtnSignInCode();
  const login = useMtnLogin();
  const [
    msisdn,
    setMsisdn,
  ] = useState<string | null>(null);
  const [
    otpOpen,
    setOtpOpen,
  ] = useState(false);
  const [
    resendAt,
    setResendAt,
  ] = useState(0);
  // The mutation settles before resolvePostLoginPath (GET /auth/two-factor) returns, so track that gap too.
  const [
    isResolving,
    setIsResolving,
  ] = useState(false);

  // ponytail: /auth/login/mtn/send and /auth/login/mtn are provisional (packages/api/src/auth/requests.ts); until the API has them this fails and shows its error.
  function send(number: string) {
    setResendAt(Date.now() + RESEND_SECONDS * 1000);
    sendCode.mutate(
      { data: { msisdn: number } },
      {
        onSuccess: (res) => {
          if (res.data?.resendAfterSeconds)
            setResendAt(Date.now() + res.data.resendAfterSeconds * 1000);
        },
        onError: error => toast.error(error.message),
      },
    );
  }

  function verify(code: string) {
    if (!msisdn)
      return Promise.resolve();
    return login.mutateAsync({
      data: {
        msisdn,
        code,
      },
    }).then(
      async (res) => {
        if (isTwoFactorChallenge(res.data)) {
          setOtpOpen(false);
          onChallenge(res.data.challengeToken);
          return;
        }
        // Resolve before syncing: once the store says "authenticated", AuthGuard redirects off /auth on its own.
        setIsResolving(true);
        const to = await resolvePostLoginPath(
          res.data.user.role,
          getReturnPath(location.state),
        );
        useAuthStore.getState().syncFromSession();
        toast.success("Login request completed.");
        navigate(
          to,
          { replace: true },
        );
      },
      (error: Error) => {
        if (isAccountTypeDisabled(error)) {
          setOtpOpen(false);
          onAccountTypeDisabled?.();
          return;
        }
        toast.error(error.message);
        throw error;
      },
    );
  }

  const form = useForm<MtnSignInFormValues>({
    resolver: zodResolver(mtnSignInSchema),
    mode: "onTouched",
    defaultValues: { mtnNumber: "" },
  });

  return (
    <Form {...form}>
      <form
        id={MTN_SIGN_IN_FORM_ID}
        onSubmit={form.handleSubmit(({ mtnNumber }) => {
          const number = normalizeMtnNumber(mtnNumber);
          if (!number)
            return;
          setMsisdn(number);
          setOtpOpen(true);
          send(number);
        })}
        className="space-y-4"
        noValidate
      >
        <FormField
          control={form.control}
          name="mtnNumber"
          render={({ field }) => (
            <FormItem>
              <FormLabel required>MTN Number</FormLabel>
              <div className="relative">
                <Smartphone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <FormControl>
                  <Input
                    type="tel"
                    inputMode="tel"
                    placeholder="0803 123 4567"
                    className="pl-10"
                    autoComplete="tel"
                    {...field}
                  />
                </FormControl>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button
          type="submit"
          form={MTN_SIGN_IN_FORM_ID}
          className="w-full"
          size="lg"
          disabled={!form.watch("mtnNumber").trim()}
        >
          <span className="flex items-center gap-2">
            Continue
            <ArrowRight className="h-4 w-4" />
          </span>
        </Button>
      </form>
      <MtnOtpDialog
        open={otpOpen}
        msisdn={msisdn}
        resendAt={resendAt}
        sending={sendCode.isPending}
        signingIn={login.isPending || isResolving}
        onResend={() => msisdn && send(msisdn)}
        onSubmit={verify}
        onCancel={() => setOtpOpen(false)}
      />
    </Form>
  );
}
