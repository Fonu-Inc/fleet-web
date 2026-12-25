import { zodResolver } from "@hookform/resolvers/zod";
import { useRejectInstallerJob } from "@truckmoov/api/auth";
import { formatPatternInTimezone } from "@truckmoov/app-core/utils/time-utils";
import { useRef } from "react";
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
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/shadcn/form";
import {
  RadioGroup, RadioGroupItem,
} from "@/components/shadcn/radio-group";
import { Textarea } from "@/components/shadcn/textarea";

const REASONS = [
  "I am busy that day",
  "It is too far for me",
  "I don't have the tools",
  "Something else",
] as const;

// The server takes one text of at most 500 characters, so the note leaves room for the longest reason and ". ".
const NOTE_MAX = 500 - 2 - Math.max(...REASONS.map(r => r.length));

const rejectOfferSchema = z.object({
  reason: z.enum(REASONS),
  note: z.string().trim().max(NOTE_MAX),
});

type RejectOfferValues = z.infer<typeof rejectOfferSchema>;

export const REJECT_OFFER_FORM_ID = "installer-reject-offer-form";

type RejectOfferFormProps = {
  /** The offer being rejected; null closes the dialog. */
  offer: {
    jobId: string;
    companyName: string;
    scheduledAt: string;
  } | null;
  zone: string;
  onClose: () => void;
  /** After a successful reject — the job is no longer the installer's. */
  onRejected?: () => void;
};

/** Asks why, then rejects. A rejected offer goes to the next installer and never comes back to this one. */
export function RejectOfferForm({
  offer, zone, onClose, onRejected,
}: RejectOfferFormProps) {
  const reject = useRejectInstallerJob();

  const form = useForm<RejectOfferValues>({
    resolver: zodResolver(rejectOfferSchema),
    defaultValues: { note: "" },
  });
  const reason = form.watch("reason");
  // Keeps the window's words in place while it fades out.
  const shownRef = useRef(offer);
  if (offer)
    shownRef.current = offer;
  const about = shownRef.current && [
    shownRef.current.companyName,
    formatPatternInTimezone(
      shownRef.current.scheduledAt,
      "EEEE d MMMM",
      zone,
    ),
  ].filter(Boolean).join(", ");

  function close() {
    form.reset();
    onClose();
  }

  function onSubmit(values: RejectOfferValues) {
    if (!offer)
      return;
    reject.mutate(
      {
        jobId: offer.jobId,
        data: { reason: values.note ? `${values.reason}. ${values.note}` : values.reason },
      },
      {
        onSuccess: () => {
          toast.success("Offer rejected.");
          close();
          onRejected?.();
        },
        onError: (error) => {
          if (error.statusCode === 409) {
            toast.error("This job changed. The list has been refreshed.");
            close();
            return;
          }
          toast.error(error.message);
        },
      },
    );
  }

  return (
    <Dialog
      open={!!offer}
      onOpenChange={open => !open && close()}
    >
      <DialogContent
        className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-lg"
        // Focus the window, not the note: on a phone that would open the keyboard over the reasons.
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          (e.currentTarget as HTMLElement).focus();
        }}
      >
        <DialogHeader className="text-left">
          <DialogTitle>Why can't you take it?</DialogTitle>
          <DialogDescription>{`${about}. The offer moves to another installer and will not come back.`}</DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form
            id={REJECT_OFFER_FORM_ID}
            className="space-y-4"
            onSubmit={form.handleSubmit(onSubmit)}
          >
            <FormField
              control={form.control}
              name="reason"
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <RadioGroup
                      aria-label="Reason"
                      value={field.value ?? ""}
                      onValueChange={field.onChange}
                      className="gap-0"
                    >
                      {REASONS.map(r => (
                        <label
                          key={r}
                          className="flex cursor-pointer items-center gap-3 border-b py-3 text-sm has-[[data-state=checked]]:font-semibold"
                        >
                          <RadioGroupItem value={r} />
                          {r}
                        </label>
                      ))}
                    </RadioGroup>
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="note"
              render={({ field }) => (
                <FormItem className="space-y-2">
                  <FormLabel>Add a note (optional)</FormLabel>
                  <FormControl>
                    <Textarea
                      rows={3}
                      placeholder="For example: nearest I can go is Yaba"
                      maxLength={NOTE_MAX}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </form>
        </Form>

        <DialogFooter className="grid grid-cols-2 gap-2 sm:flex sm:space-x-0">
          <Button
            type="button"
            variant="outline"
            onClick={close}
          >
            Keep offer
          </Button>
          <Button
            type="submit"
            form={REJECT_OFFER_FORM_ID}
            variant="destructive"
            disabled={!reason}
            loading={reject.isPending}
          >
            Reject offer
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
