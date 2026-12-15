import {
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
import { DeviceModelApprovalTab } from "@/features/devices/components/ui/DeviceModelApprovalTab";
import { DeviceSetupRequestsQueue } from "@/features/devices/components/ui/DeviceSetupRequestsQueue";
import { DeviceStockWaitlist } from "@/features/devices/components/ui/DeviceStockWaitlist";
import { PlatformDeviceManagement } from "@/features/devices/components/ui/PlatformDeviceManagement";
import { UnpaidStockHolds } from "@/features/devices/components/ui/UnpaidStockHolds";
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
  "requests": {
    title: "Device Requests",
    description: "Customer device requests. Device partners approve the ones they can fill; you approve or reject the rest.",
  },
  "waitlist": {
    title: "Stock Waitlist",
    description: "See who is waiting for a device model, how many units are still needed, and stock reserved for them.",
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
              value="requests"
              className="flex items-center gap-2"
            >
              <ClipboardCheck className="h-4 w-4" />
              Device Requests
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
          value="requests"
          className="mt-4"
        >
          <DeviceSetupRequestsQueue />
        </TabsContent>

        <TabsContent
          value="waitlist"
          className="mt-4 space-y-4"
        >
          <UnpaidStockHolds />
          <DeviceStockWaitlist />
        </TabsContent>
      </Tabs>
    </div>
  );
}
