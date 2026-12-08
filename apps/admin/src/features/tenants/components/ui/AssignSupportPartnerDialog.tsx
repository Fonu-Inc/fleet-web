import {
  Check, Search, UserRound,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/shadcn/alert-dialog";
import { Button } from "@/components/shadcn/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import { Input } from "@/components/shadcn/input";
import { useBackOfficeStore } from "@/shared/stores/backOfficeStore";
import { useSupportPartnerStore } from "@/shared/stores/supportPartnerStore";
import { backOfficeAccess } from "@/shared/utils/backOffice";

type Customer = {
  id: string; name: string;
};

/**
 * Assign or change an enterprise tenant's support partner (the design's `yHe`).
 *
 * ponytail: assignments live in the browser-local support store until the API
 * has support partners.
 */
export function AssignSupportPartnerDialog({
  customer, open, onOpenChange,
}: {
  customer: Customer | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const access = backOfficeAccess(useBackOfficeStore(s => s.persona));
  const partners = useSupportPartnerStore(s => s.partners);
  const assignments = useSupportPartnerStore(s => s.assignments);
  const assign = useSupportPartnerStore(s => s.assign);
  const [
    search,
    setSearch,
  ] = useState("");
  const [
    selected,
    setSelected,
  ] = useState("");
  const [
    error,
    setError,
  ] = useState("");

  // Reset the picker each time it opens for a customer (state adjusted during render).
  const openedFor = open ? customer?.id ?? "" : null;
  const [
    shownFor,
    setShownFor,
  ] = useState<string | null>(null);
  if (openedFor !== shownFor) {
    setShownFor(openedFor);
    if (openedFor !== null) {
      setSearch("");
      setSelected(customer ? assignments[customer.id] ?? "" : "");
      setError("");
    }
  }

  const confirm = () => {
    if (!customer || !selected || !access.canAssignPartners)
      return;
    try {
      assign(
        customer.id,
        selected,
      );
      toast.success(`Support partner assigned to ${customer.name}.`);
      onOpenChange(false);
    }
    catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't assign this partner. Please try again.");
    }
  };

  const customersOf = (partnerId: string) => Object.values(assignments).filter(id => id === partnerId).length;
  const visible = partners.filter(p => `${p.fullName} ${p.email}`.toLowerCase().includes(search.toLowerCase()));

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
    >
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{customer && assignments[customer.id] ? "Change support partner" : "Assign support partner"}</DialogTitle>
          <DialogDescription className="break-words">
            {`Select a support partner for ${customer?.name ?? ""}.`}
          </DialogDescription>
        </DialogHeader>
        <div className="relative">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            aria-label="Search support partners"
            className="pl-9"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search by name or email"
          />
        </div>
        {error && (
          <div
            role="alert"
            className="space-y-2 text-sm text-destructive"
          >
            <p>{error}</p>
          </div>
        )}
        <div className="max-h-[40vh] overflow-y-auto space-y-2">
          {visible.map(partner => (
            <Button
              key={partner.id}
              variant="outline"
              aria-pressed={selected === partner.id}
              onClick={() => setSelected(partner.id)}
              className={`h-auto w-full justify-start gap-3 p-3 text-left ${selected === partner.id ? "border-primary bg-primary/5" : ""}`}
            >
              <UserRound className="h-5 w-5 shrink-0 text-primary" />
              <span className="min-w-0 flex-1">
                <span className="block whitespace-normal break-words font-medium">{partner.fullName}</span>
                <span className="block whitespace-normal break-all text-xs text-muted-foreground">{partner.email}</span>
                <span className="block text-xs text-muted-foreground mt-1">{`${customersOf(partner.id)} customers`}</span>
              </span>
              {selected === partner.id && <Check className="h-4 w-4 shrink-0 text-primary" />}
            </Button>
          ))}
          {visible.length === 0 && (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {partners.length === 0 ? "No support partners yet. Invite one from Settings." : "No support partners match your search."}
            </p>
          )}
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            onClick={confirm}
            disabled={!selected}
          >
            Confirm
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * The "Support partner" section of an enterprise tenant's details (the design's
 * `drs`): the assigned partner with Change and Remove, or Unassigned with Assign.
 */
export function SupportPartnerSection({ customer }: { customer: Customer }) {
  const access = backOfficeAccess(useBackOfficeStore(s => s.persona));
  const partners = useSupportPartnerStore(s => s.partners);
  const assignments = useSupportPartnerStore(s => s.assignments);
  const assign = useSupportPartnerStore(s => s.assign);
  const partner = partners.find(p => p.id === assignments[customer.id]);
  const [
    assignOpen,
    setAssignOpen,
  ] = useState(false);
  const [
    removeOpen,
    setRemoveOpen,
  ] = useState(false);

  return (
    <section className="space-y-3 border-t pt-5">
      <div>
        <h4 className="font-medium">Support partner</h4>
        <p className="text-xs text-muted-foreground">Customer support contact for this enterprise.</p>
      </div>
      {partner
        ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-medium break-words">{partner.fullName}</p>
                <p className="text-sm text-muted-foreground break-all">{partner.email}</p>
              </div>
              {access.canAssignPartners && (
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setAssignOpen(true)}
                  >
                    Change
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive"
                    onClick={() => setRemoveOpen(true)}
                  >
                    Remove
                  </Button>
                </div>
              )}
            </div>
          )
        : (
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">Unassigned</p>
              {access.canAssignPartners && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setAssignOpen(true)}
                >
                  Assign
                </Button>
              )}
            </div>
          )}
      <AssignSupportPartnerDialog
        customer={customer}
        open={assignOpen}
        onOpenChange={setAssignOpen}
      />
      <AlertDialog
        open={removeOpen}
        onOpenChange={setRemoveOpen}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove support partner?</AlertDialogTitle>
            <AlertDialogDescription>This customer will become unassigned. 1 customer is affected. Existing tickets remain unchanged.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <Button
              variant="destructive"
              onClick={() => {
                assign(
                  customer.id,
                  null,
                );
                setRemoveOpen(false);
                toast.success(`Support partner removed from ${customer.name}.`);
              }}
            >
              Remove
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
