import { Ticket } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/shadcn/button";
import { useAuthStore } from "@/features/auth/stores/authStore";
import { LogTicketDialog } from "@/features/help/components/ui/LogTicketDialog";
import { TicketsPanel } from "@/features/help/components/ui/TicketsPanel";
import { useSupportAccess } from "@/features/help/hooks/useSupportAccess";
import { PageHeader } from "@/shared/components/layout/PageHeader";

export default function TicketsPage() {
  const { canManage } = useSupportAccess();
  // The design shows Reporter (table column and Log Ticket row) to enterprise
  // roles only; an owner-operator reports every ticket themselves.
  const showReporter = useAuthStore(s => s.user?.role) !== "OWNER_OPERATOR";
  const [
    logTicketOpen,
    setLogTicketOpen,
  ] = useState(false);

  return (
    <>
      <PageHeader
        title="Ticketing & Support"
        description="View tickets and report issues to the platform"
        actions={canManage && (
          <Button
            size="sm"
            onClick={() => setLogTicketOpen(true)}
            className="shrink-0"
          >
            <Ticket className="h-4 w-4 mr-2" />
            Log Ticket
          </Button>
        )}
      />
      <div className="mt-3 space-y-6">
        <TicketsPanel showReporter={showReporter} />
      </div>
      <LogTicketDialog
        open={logTicketOpen}
        onOpenChange={setLogTicketOpen}
        showReporter={showReporter}
      />
    </>
  );
}
