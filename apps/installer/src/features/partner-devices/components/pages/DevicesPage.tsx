import type { DeviceModel } from "@/shared/utils/partnerDemoSeed";
import {
  Boxes, ClipboardList, Cpu, Hourglass, PackageCheck, Plus,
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
import { DeviceRequests } from "@/features/partner-devices/components/ui/DeviceRequests";
import { StockWaitlist } from "@/features/partner-devices/components/ui/StockWaitlist";
import { PageTitle } from "@/shared/components/layout/PageTitle";
import { useOnboardingStore } from "@/shared/stores/partnerOnboardingStore";
import { usePartnerStore } from "@/shared/stores/partnerStore";

type View = "management" | "stock" | "approval";
type StockView = "available" | "waitlist";

const TITLES: Record<View | "waitlist", {
  title: string;
  description: string;
}> = {
  management: {
    title: "Devices Assigned",
    description: "View devices assigned to your customers and their installation jobs.",
  },
  approval: {
    title: "Device Requests",
    description: "View customer device requests and their stock allocation progress.",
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

/**
 * Devices (`/inventory`): Assigned Devices, Stock (Available Stock / Stock Waitlist) and
 * Device Request, switched by `?view=` and `&screen=waitlist` like the design.
 */
export default function DevicesPage() {
  const [
    params,
    setParams,
  ] = useSearchParams();
  const viewParam = params.get("view");
  const view: View = viewParam === "waitlist" || viewParam === "catalog"
    ? "stock"
    : viewParam === "approval" || viewParam === "stock" ? viewParam : "management";
  const stockView: StockView = viewParam === "waitlist" || params.get("screen") === "waitlist" ? "waitlist" : "available";
  const heading = TITLES[view === "stock" && stockView === "waitlist" ? "waitlist" : view];

  const saveModel = usePartnerStore(s => s.saveModel);
  const markStep = useOnboardingStore(s => s.markStep);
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
              value="stock"
              className={TRIGGER_CLASS}
            >
              <Boxes className="h-4 w-4" />
              Stock
            </TabsTrigger>
            <TabsTrigger
              value="approval"
              className={TRIGGER_CLASS}
            >
              <ClipboardList className="h-4 w-4" />
              Device Request
            </TabsTrigger>
          </TabsList>
        </div>
        {view === "stock" && (
          <Tabs
            value={stockView}
            onValueChange={v => setParams(v === "waitlist"
              ? {
                  view: "stock",
                  screen: "waitlist",
                }
              : { view: "stock" })}
            className="mb-6"
          >
            <TabsList className="h-auto justify-start gap-1 rounded-xl">
              <TabsTrigger
                value="available"
                className={TRIGGER_CLASS}
              >
                <PackageCheck className="h-4 w-4" />
                Available Stock
              </TabsTrigger>
              <TabsTrigger
                value="waitlist"
                className={TRIGGER_CLASS}
              >
                <Hourglass className="h-4 w-4" />
                Stock Waitlist
              </TabsTrigger>
            </TabsList>
          </Tabs>
        )}
        <PageTitle
          title={heading.title}
          description={heading.description}
          actions={view === "stock" && stockView === "available"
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
          value="approval"
          className="mt-4"
        >
          <DeviceRequests />
        </TabsContent>
        <TabsContent
          value="stock"
          className="mt-4"
        >
          {stockView === "waitlist" ? <StockWaitlist /> : <AvailableStock onEditModel={setEditing} />}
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
            return;
          }
          markStep("model");
          // An approved model's edits go to approval as its next version. The API has no drafts, so
          // "Save as Draft" submits too and says so, where the design says "Draft saved.".
          toast.success(current?.status === "Approved" ? "New version submitted for approval. Installers keep using the current version." : "Model submitted for approval.");
          setEditing(null);
        }}
      />
      <AddStockDialog
        open={addingStock}
        onOpenChange={setAddingStock}
      />
    </>
  );
}
