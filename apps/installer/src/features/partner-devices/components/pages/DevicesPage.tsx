import type { DeviceModel } from "@/shared/utils/partnerDemoSeed";
import {
  Boxes, Cpu, Hourglass, Inbox, PackageCheck, Plus,
} from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";
import {
  Tabs, TabsContent, TabsList, TabsTrigger,
} from "@/components/shadcn/tabs";
import { AddStockDialog } from "@/features/partner-devices/components/ui/AddStockDialog";
import { AssignedDevices } from "@/features/partner-devices/components/ui/AssignedDevices";
import { AvailableStock } from "@/features/partner-devices/components/ui/AvailableStock";
import { DeviceModelDialog } from "@/features/partner-devices/components/ui/DeviceModelDialog";
import { PaidOrders } from "@/features/partner-devices/components/ui/PaidOrders";
import { StockWaitlist } from "@/features/partner-devices/components/ui/StockWaitlist";
import { PageTitle } from "@/shared/components/layout/PageTitle";
import { usePartnerStore } from "@/shared/stores/partnerStore";

type View = "management" | "requests" | "stock" | "waitlist";

const TITLES: Record<View, {
  title: string;
  description: string;
}> = {
  management: {
    title: "Devices Assigned",
    description: "View devices assigned to your customers and their installation jobs.",
  },
  requests: {
    title: "Device Orders",
    description: "Paid customer orders for your models and the trackers the platform allocated. Change a tracker until its installation starts.",
  },
  stock: {
    title: "Available Stock",
    description: "Register device models, upload your physical devices and track every device you hold.",
  },
  waitlist: {
    title: "Stock Waitlist",
    description: "See the devices customers requested that were not available, and how many units are still required.",
  },
};

const LIST_CLASS = "h-auto max-w-full flex-wrap gap-1 rounded-xl";
const TRIGGER_CLASS = "flex items-center gap-2 rounded-lg px-3.5";

/** `?view=` → tab. Older links (`view=catalog`, `screen=waitlist`) still land on the right tab. */
function viewOf(params: URLSearchParams): View {
  const view = params.get("view");
  if (view === "waitlist" || params.get("screen") === "waitlist")
    return "waitlist";
  if (view === "requests")
    return "requests";
  return view === "stock" || view === "catalog" ? "stock" : "management";
}

/** Devices (`/inventory`): Assigned Devices, Device Orders, Stock and Stock Waitlist, switched by `?view=` like the design. */
export default function DevicesPage() {
  const [
    params,
    setParams,
  ] = useSearchParams();
  const view = viewOf(params);
  const heading = TITLES[view];

  const saveModel = usePartnerStore(s => s.saveModel);
  const [
    editing,
    setEditing,
  ] = useState<DeviceModel | "new" | null>(null);
  const [
    addingStock,
    setAddingStock,
  ] = useState(false);

  return (
    <>
      <Tabs
        value={view}
        onValueChange={v => setParams(v === "management" ? {} : { view: v })}
      >
        <div className="mb-8 flex justify-center">
          <TabsList className={LIST_CLASS}>
            <TabsTrigger
              value="management"
              className={TRIGGER_CLASS}
            >
              <Cpu className="h-4 w-4" />
              Assigned Devices
            </TabsTrigger>
            <TabsTrigger
              value="requests"
              className={TRIGGER_CLASS}
            >
              <Inbox className="h-4 w-4" />
              Device Orders
            </TabsTrigger>
            <TabsTrigger
              value="stock"
              className={TRIGGER_CLASS}
            >
              <Boxes className="h-4 w-4" />
              Stock
            </TabsTrigger>
            <TabsTrigger
              value="waitlist"
              className={TRIGGER_CLASS}
            >
              <Hourglass className="h-4 w-4" />
              Stock Waitlist
            </TabsTrigger>
          </TabsList>
        </div>
        <PageTitle
          title={heading.title}
          description={heading.description}
          actions={view === "stock"
            ? (
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <Button
                    variant="outline"
                    onClick={() => setEditing("new")}
                  >
                    <Plus className="mr-1 h-4 w-4" />
                    Add Device Model
                  </Button>
                  <Button onClick={() => setAddingStock(true)}>
                    <PackageCheck className="mr-1 h-4 w-4" />
                    Add Stock
                  </Button>
                </div>
              )
            : undefined}
        />
        <TabsContent
          value="management"
          className="mt-4"
        >
          <AssignedDevices />
        </TabsContent>
        <TabsContent
          value="requests"
          className="mt-4"
        >
          <PaidOrders />
        </TabsContent>
        <TabsContent
          value="stock"
          className="mt-4"
        >
          <AvailableStock />
        </TabsContent>
        <TabsContent
          value="waitlist"
          className="mt-4"
        >
          <StockWaitlist />
        </TabsContent>
      </Tabs>

      <DeviceModelDialog
        open={editing !== null}
        model={editing === "new" ? null : editing}
        onOpenChange={open => !open && setEditing(null)}
        onSave={async (draft, submit) => {
          const current = editing === "new" ? null : editing;
          const result = await saveModel(
            draft,
            {
              id: current?.id,
              submit,
            },
          );
          if (!result.ok) {
            toast.error(result.error);
            return result.error;
          }
          // An approved model's edits go to approval as its next version. The API has no drafts, so
          // "Save as Draft" submits too and says so, where the design says "Draft saved.".
          toast.success(current?.status === "Approved" ? "New version submitted for approval. Installers keep using the current version." : "Model submitted for approval.");
          setEditing(null);
          return null;
        }}
      />
      <AddStockDialog
        open={addingStock}
        onOpenChange={setAddingStock}
      />
    </>
  );
}
