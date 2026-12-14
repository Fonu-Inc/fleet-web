import type { CreatePartnerTicketInput } from "@truckmoov/api/auth/device-partner";
import {
  useAttachPartnerTicketFiles, useCreatePartnerTicket,
} from "@truckmoov/api/auth/device-partner";
import { toast } from "sonner";

/** Raises the ticket, then uploads the picked files to it. True once the ticket exists. */
export function useRaiseTicket() {
  const create = useCreatePartnerTicket();
  const attach = useAttachPartnerTicketFiles();

  const raise = async (input: CreatePartnerTicketInput, files: File[]) => {
    let ticketId: string;
    try {
      ticketId = (await create.mutateAsync(input)).id;
    }
    catch (error) {
      toast.error((error as { message?: string })?.message ?? "Unable to raise the ticket.");
      return false;
    }
    if (files.length) {
      try {
        await attach.mutateAsync({
          id: ticketId, files,
        });
      }
      catch (error) {
        toast.warning(`Ticket raised, but the files were not attached: ${(error as { message?: string })?.message ?? "upload failed"}. Add them from the ticket.`);
        return true;
      }
    }
    toast.success("Ticket submitted to partner support.");
    return true;
  };

  return {
    raise,
    pending: create.isPending || attach.isPending,
  };
}
