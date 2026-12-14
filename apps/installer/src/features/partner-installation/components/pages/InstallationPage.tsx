import { Plus } from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router";
import { Button } from "@/components/shadcn/button";
import {
  Tabs, TabsContent, TabsList, TabsTrigger,
} from "@/components/shadcn/tabs";
import { InstallationsTab } from "@/features/partner-installation/components/ui/InstallationsTab";
import { InstallersTab } from "@/features/partner-installation/components/ui/InstallersTab";
import { WaitlistTab } from "@/features/partner-installation/components/ui/WaitlistTab";
import { PageTitle } from "@/shared/components/layout/PageTitle";
import { usePlatformInvites } from "@/shared/hooks/usePlatformInvites";

type Tab = "installers" | "installations" | "waitlist";

const TITLES: Record<Tab, {
  title: string;
  description: string;
}> = {
  installers: {
    title: "Installers",
    description: "Monitor your installers, their service areas, capabilities and availability.",
  },
  installations: {
    title: "Installations",
    description: "Track customer installations from assignment to completion.",
  },
  waitlist: {
    title: "Installation Waitlist",
    description: "Installations awaiting an installer, with locations none of your installers covers flagged for attention.",
  },
};

/** Installation (`/installations`): Installers, Installations and Waitlist, switched by `?tab=`. */
export default function InstallationPage() {
  const [
    params,
    setParams,
  ] = useSearchParams();
  const raw = params.get("tab");
  const tab: Tab = raw === "installations" || raw === "waitlist" ? raw : "installers";
  const invitesOn = usePlatformInvites("invites_installers");
  const [
    adding,
    setAdding,
  ] = useState(false);
  const {
    title, description,
  } = TITLES[tab];

  return (
    <Tabs
      value={tab}
      onValueChange={v => setParams({ tab: v })}
      className="min-w-0 space-y-4"
    >
      <div className="flex justify-center">
        <TabsList className="h-auto max-w-full flex-wrap gap-1 rounded-xl">
          <TabsTrigger
            value="installers"
            className="rounded-lg px-3.5"
          >
            Installers
          </TabsTrigger>
          <TabsTrigger
            value="installations"
            className="rounded-lg px-3.5"
          >
            Installations
          </TabsTrigger>
          <TabsTrigger
            value="waitlist"
            className="rounded-lg px-3.5"
          >
            Waitlist
          </TabsTrigger>
        </TabsList>
      </div>
      <PageTitle
        title={title}
        description={description}
        actions={tab === "installers" && invitesOn
          ? (
              <Button onClick={() => setAdding(true)}>
                <Plus className="mr-1 h-4 w-4" />
                Add Installer
              </Button>
            )
          : undefined}
      />
      <TabsContent
        value="installers"
        className="space-y-6"
      >
        <InstallersTab
          addOpen={adding}
          onAddOpenChange={setAdding}
        />
      </TabsContent>
      <TabsContent
        value="installations"
        className="space-y-6"
      >
        <InstallationsTab />
      </TabsContent>
      <TabsContent
        value="waitlist"
        className="space-y-6"
      >
        <WaitlistTab />
      </TabsContent>
    </Tabs>
  );
}
