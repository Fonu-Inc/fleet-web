import {
  Bell, Palette, ShieldCheck, User,
} from "lucide-react";
import { useSearchParams } from "react-router";
import {
  Tabs, TabsContent, TabsList, TabsTrigger,
} from "@/components/shadcn/tabs";
import { AccountSecurityCard } from "@/features/partner-settings/components/ui/AccountSecurityCard";
import { BrandingSettings } from "@/features/partner-settings/components/ui/BrandingSettings";
import { CompanyProfileCard } from "@/features/partner-settings/components/ui/CompanyProfileCard";
import { NotificationSettings } from "@/features/partner-settings/components/ui/NotificationSettings";
import { PageTitle } from "@/shared/components/layout/PageTitle";

type Tab = "profile" | "security" | "notifications" | "branding";

const TITLES: Record<Tab, [string, string]> = {
  profile: [
    "Profile",
    "Manage your company details and support contacts.",
  ],
  branding: [
    "Branding",
    "Set your profile picture and portal colours.",
  ],
  security: [
    "Account & Security",
    "Manage your password and sign-in protection.",
  ],
  notifications: [
    "Notifications",
    "Choose which device, stock, installation and installer updates you are notified about.",
  ],
};

const TRIGGER = "gap-2 rounded-lg px-3.5";

/** Settings (`/settings?tab=`): Profile, Account & Security, Notifications and Branding. */
export default function SettingsPage() {
  const [
    params,
    setParams,
  ] = useSearchParams();
  const raw = params.get("tab");
  const tab: Tab = raw === "security" || raw === "notifications" || raw === "branding" ? raw : "profile";
  const [
    title,
    description,
  ] = TITLES[tab];

  return (
    <Tabs
      value={tab}
      onValueChange={v => setParams(
        (p) => {
          const next = new URLSearchParams(p);
          next.set(
            "tab",
            v,
          );
          return next;
        },
        { replace: true },
      )}
      className="space-y-6"
    >
      <TabsList className="mx-auto flex h-auto w-fit max-w-full flex-wrap justify-center gap-1 rounded-xl">
        <TabsTrigger
          value="profile"
          className={TRIGGER}
        >
          <User className="h-4 w-4" />
          Profile
        </TabsTrigger>
        <TabsTrigger
          value="security"
          className={TRIGGER}
        >
          <ShieldCheck className="h-4 w-4" />
          Account & Security
        </TabsTrigger>
        <TabsTrigger
          value="notifications"
          className={TRIGGER}
        >
          <Bell className="h-4 w-4" />
          Notifications
        </TabsTrigger>
        <TabsTrigger
          value="branding"
          className={TRIGGER}
        >
          <Palette className="h-4 w-4" />
          Branding
        </TabsTrigger>
      </TabsList>
      <PageTitle
        title={title}
        description={description}
      />
      <TabsContent
        value="profile"
        className="space-y-6"
      >
        <CompanyProfileCard />
      </TabsContent>
      <TabsContent value="security"><AccountSecurityCard /></TabsContent>
      <TabsContent value="notifications"><NotificationSettings /></TabsContent>
      <TabsContent value="branding"><BrandingSettings /></TabsContent>
    </Tabs>
  );
}
