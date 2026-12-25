import type { ServerErrorResponse } from "@truckmoov/api/lib/types";
import {
  useAddInstallerPasskey, useStartInstallerPasskey,
} from "@truckmoov/api/auth/installer-passkeys";
import { PasswordFieldControl } from "@truckmoov/reusables/components/app/PasswordFieldControl";
import { RecoveryCodes } from "@truckmoov/reusables/components/auth/TwoFactorParts";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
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
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/shadcn/form";
import { createPasskey } from "@/features/auth/utils/passkey";

/**
 * Adds a passkey for this computer. The server asks for the password unless the installer signed in
 * less than 10 minutes ago, and gives recovery codes when the account has none yet.
 * Call `addPasskey` from a click (browsers require one) and render `passkeyDialog`.
 */
export function useAddPasskey() {
  const start = useStartInstallerPasskey();
  const save = useAddInstallerPasskey();
  const form = useForm<{ password: string }>({ defaultValues: { password: "" } });
  const [
    open,
    setOpen,
  ] = useState(false);
  // Kept after closing, so the window doesn't change while it fades out.
  const [
    codes,
    setCodes,
  ] = useState<string[] | null>(null);
  const [
    pending,
    setPending,
  ] = useState(false);

  function show(newCodes: string[] | null) {
    form.reset();
    setCodes(newCodes);
    setOpen(true);
  }

  async function add(currentPassword?: string) {
    setPending(true);
    try {
      const options = await start.mutateAsync(currentPassword ? { currentPassword } : {});
      const { recoveryCodes } = await save.mutateAsync(await createPasskey(options));
      toast.success("Passkey added.");
      if (recoveryCodes.length)
        show(recoveryCodes);
      else
        setOpen(false);
    }
    catch (e) {
      const error = e as Partial<ServerErrorResponse>;
      if (error.code === "password_required") {
        show(null);
        return;
      }
      if (currentPassword && (error.code === "wrong_password" || error.statusCode === 429)) {
        form.setError(
          "password",
          { message: error.message },
        );
        return;
      }
      setOpen(false);
      if (e instanceof DOMException && e.name === "InvalidStateError")
        toast.error("This computer already has a passkey for your account.");
      else if (error.code === "passkey_expired")
        toast.error("That took too long. Add the passkey again.");
      else
        toast.error(error.statusCode && error.message ? error.message : "No passkey was added.");
    }
    finally {
      setPending(false);
    }
  }

  const passkeyDialog = (
    <Dialog
      open={open}
      onOpenChange={next => !next && !pending && setOpen(false)}
    >
      <DialogContent
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl sm:max-w-md"
        // The codes are shown once: a stray click beside the window must not lose them.
        onInteractOutside={event => codes && event.preventDefault()}
      >
        <DialogHeader className="text-left">
          <DialogTitle>{codes ? "Save your recovery codes" : "Add a passkey"}</DialogTitle>
          <DialogDescription>
            {codes
              ? "Each one signs you in once if you can't use your passkey. You won't see them again."
              : "Enter your password first, so nobody else can add one to your account."}
          </DialogDescription>
        </DialogHeader>
        {codes
          ? (
              <RecoveryCodes
                codes={codes}
                onDone={() => setOpen(false)}
              />
            )
          : (
              <Form {...form}>
                <form
                  onSubmit={form.handleSubmit(({ password }) => add(password))}
                  className="space-y-5"
                >
                  <FormField
                    control={form.control}
                    name="password"
                    rules={{ required: "Enter your password." }}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Password</FormLabel>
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
                  <div className="grid grid-cols-2 gap-3">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={pending}
                      onClick={() => setOpen(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      loading={pending}
                    >
                      Continue
                    </Button>
                  </div>
                </form>
              </Form>
            )}
      </DialogContent>
    </Dialog>
  );

  return {
    addPasskey: () => void add(),
    adding: pending,
    passkeyDialog,
  };
}
