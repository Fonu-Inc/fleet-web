import {
  BookOpen,
  ClipboardCheck,
  Cpu,
  Hourglass,
  ShieldCheck,
} from "lucide-react";
import { useSearchParams } from "react-router";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/shadcn/tabs";
import { DeviceCatalogManager } from "@/features/devices/components/ui/DeviceCatalogManager";
import { DeviceInventoryModels } from "@/features/devices/components/ui/DeviceInventoryModels";
import { DeviceModelApprovalTab } from "@/features/devices/components/ui/DeviceModelApprovalTab";
import { DeviceSetupRequestsQueue } from "@/features/devices/components/ui/DeviceSetupRequestsQueue";
import { DeviceStockWaitlist } from "@/features/devices/components/ui/DeviceStockWaitlist";
import { PlatformDeviceManagement } from "@/features/devices/components/ui/PlatformDeviceManagement";
import { PageTitle } from "@/shared/components/layout/PageTitle";

const TAB_HEADINGS: Record<string, {
  title: string;
  description: string;
}> = {
  "management": {
    title: "Devices Assigned",
    description: "View and manage devices that have been assigned to customers and their respective fleets.",
  },
  "model-approval": {
    title: "Device Approval",
    description: "Review the device models submitted by device partners, then approve or reject each request.",
  },
  "approval": {
    title: "Device Requests",
    description: "Review and manage device requests submitted by customers, including their request status and approval progress.",
  },
  "waitlist": {
    title: "Stock Waitlist", description: "Review stock requests, payment offers and paid units ready to assign.",
  },
  "catalog": {
    title: "Device Inventory",
    description: "Monitor available devices, track stock levels, and manage the platform's device inventory.",
  },
};

export default function PlatformDevices() {
  // The tab lives in the URL so an alert can link straight to Device Approval.
  const [
    searchParams,
    setSearchParams,
  ] = useSearchParams();
  const tab = searchParams.get("tab");
  const activeTab = tab && tab in TAB_HEADINGS ? tab : "management";
  const heading = TAB_HEADINGS[activeTab] ?? TAB_HEADINGS.management;

  return (
    <div className="space-y-6">
      <Tabs
        value={activeTab}
        onValueChange={v => setSearchParams(v === "management" ? {} : { tab: v })}
      >
        <div className="flex justify-center">
          <TabsList className="h-auto max-w-full flex-wrap gap-1">
            <TabsTrigger
              value="management"
              className="flex items-center gap-2"
            >
              <Cpu className="h-4 w-4" />
              Assigned Devices
            </TabsTrigger>
            <TabsTrigger
              value="model-approval"
              className="flex items-center gap-2"
            >
              <ShieldCheck className="h-4 w-4" />
              Device Approval
            </TabsTrigger>
            <TabsTrigger
              value="approval"
              className="flex items-center gap-2"
            >
              <ClipboardCheck className="h-4 w-4" />
              Device Request
            </TabsTrigger>
            <TabsTrigger
              value="catalog"
              className="flex items-center gap-2"
            >
              <BookOpen className="h-4 w-4" />
              Device Inventory
            </TabsTrigger>
            <TabsTrigger
              value="waitlist"
              className="flex items-center gap-2"
            >
              <Hourglass className="h-4 w-4" />
              Stock Waitlist
            </TabsTrigger>
          </TabsList>
        </div>

        <PageTitle
          title={heading.title}
          description={heading.description}
        />

        <TabsContent
          value="management"
          className="mt-4"
        >
          <PlatformDeviceManagement />
        </TabsContent>

        <TabsContent
          value="model-approval"
          className="mt-4"
        >
          <DeviceModelApprovalTab />
        </TabsContent>

        <TabsContent
          value="approval"
          className="mt-4"
        >
          <DeviceSetupRequestsQueue />
        </TabsContent>

        <TabsContent
          value="catalog"
          className="mt-4"
        >
          <Tabs defaultValue="inventory">
            <div className="mb-4 flex justify-center">
              <TabsList aria-label="Device Inventory views">
                <TabsTrigger value="inventory">Inventory</TabsTrigger>
                <TabsTrigger value="models">Models</TabsTrigger>
              </TabsList>
            </div>
            <TabsContent value="inventory">
              <DeviceCatalogManager />
            </TabsContent>
            <TabsContent value="models">
              <DeviceInventoryModels />
            </TabsContent>
          </Tabs>
        </TabsContent>
        <TabsContent
          value="waitlist"
          className="mt-4"
        >
          <DeviceStockWaitlist />
        </TabsContent>
      </Tabs>
    </div>
  );
}
