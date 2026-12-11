import { useQuery } from "@tanstack/react-query";
import {
  getSupportPartnersQueryOptions, getSystemTenantsQueryOptions, useAssignTenantSupportPartner,
} from "@truckmoov/api/auth";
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
import { PaginationBar } from "@/components/shadcn/data-table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import { Input } from "@/components/shadcn/input";
import { errorMessage } from "@/features/tenants/utils/onboarding";
import { useBackOfficePersona } from "@/shared/hooks/useBackOfficePersona";
import { backOfficeAccess } from "@/shared/utils/backOffice";

const PARTNERS_PER_PAGE = 5;

type Customer = {
  id: string;
  name: string;
  supportPartner?: {
    id: string; name: string;
  } | null;
};

/** Assign or change an enterprise tenant's support partner (the design's `yHe`). */
export function AssignSupportPartnerDialog({
  customer, open, onOpenChange,
}: {
  customer: Customer | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const access = backOfficeAccess(useBackOfficePersona());
  const directory = useQuery({
    ...getSupportPartnersQueryOptions(),
    enabled: open,
  });
  const partners = (directory.data?.data.items ?? []).filter(p => p.accountStatus === "enabled");
  const assign = useAssignTenantSupportPartner();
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
  const [
    page,
    setPage,
  ] = useState(1);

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
      setPage(1);
      setSelected(customer?.supportPartner?.id ?? "");
      setError("");
    }
  }

  const confirm = () => {
    if (!customer || !selected || !access.canAssignPartners)
      return;
    assign.mutate(
      {
        tenantId: customer.id, partnerId: selected,
      },
      {
        onSuccess: () => {
          toast.success(`Support partner assigned to ${customer.name}.`);
          onOpenChange(false);
        },
        onError: e => setError(errorMessage(
          e,
          "Couldn't assign this partner. Please try again.",
        )),
      },
    );
  };

  const matching = partners.filter(p => `${p.name} ${p.email}`.toLowerCase().includes(search.toLowerCase()));
  const visible = matching.slice(
    (page - 1) * PARTNERS_PER_PAGE,
    page * PARTNERS_PER_PAGE,
  );

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
    >
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{customer?.supportPartner ? "Change support partner" : "Assign support partner"}</DialogTitle>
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
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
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
        <div className="space-y-2">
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
                <span className="block whitespace-normal break-words font-medium">{partner.name}</span>
                <span className="block whitespace-normal break-all text-xs text-muted-foreground">{partner.email}</span>
                <span className="block text-xs text-muted-foreground mt-1">{`${partner.tenantCount} customers`}</span>
              </span>
              {selected === partner.id && <Check className="h-4 w-4 shrink-0 text-primary" />}
            </Button>
          ))}
          {directory.isLoading && <p className="py-6 text-center text-sm text-muted-foreground">Loading support partners…</p>}
          {directory.error && (
            <p className="py-6 text-center text-sm text-destructive">
              {errorMessage(
                directory.error,
                "Couldn't load support partners.",
              )}
            </p>
          )}
          {!directory.isLoading && !directory.error && matching.length === 0 && (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {partners.length === 0 ? "No support partners yet. Invite one from Settings." : "No support partners match your search."}
            </p>
          )}
        </div>
        {matching.length > PARTNERS_PER_PAGE && (
          <PaginationBar
            pagination={{
              page,
              pageSize: PARTNERS_PER_PAGE,
              total: matching.length,
              onPageChange: setPage,
            }}
          />
        )}
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            onClick={confirm}
            disabled={!selected || assign.isPending}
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
  const access = backOfficeAccess(useBackOfficePersona());
  const assign = useAssignTenantSupportPartner();
  // The list query is what an assignment refreshes, so read the partner from it.
  const listed = useQuery(getSystemTenantsQueryOptions()).data?.data.tenants.find(t => t.id === customer.id);
  const partner = (listed ? listed.supportPartner : customer.supportPartner) ?? null;
  const directory = useQuery({
    ...getSupportPartnersQueryOptions(),
    enabled: !!partner && access.canAssignPartners,
  });
  const partnerEmail = directory.data?.data.items.find(p => p.id === partner?.id)?.email;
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
                <p className="font-medium break-words">{partner.name}</p>
                {partnerEmail && <p className="text-sm text-muted-foreground break-all">{partnerEmail}</p>}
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
              disabled={assign.isPending}
              onClick={() => assign.mutate(
                {
                  tenantId: customer.id, partnerId: null,
                },
                {
                  onSuccess: () => {
                    setRemoveOpen(false);
                    toast.success(`Support partner removed from ${customer.name}.`);
                  },
                  onError: e => toast.error(errorMessage(
                    e,
                    "Couldn't remove the support partner.",
                  )),
                },
              )}
            >
              Remove
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
