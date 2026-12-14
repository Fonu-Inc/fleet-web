import type { LucideIcon } from "lucide-react";
import { useFeatures } from "@truckmoov/reusables/hooks/useFeatures";
import {
  ChevronRight, Cpu, CreditCard, FileChartColumnIncreasing, MapPin, Package, Settings, Smartphone, Truck, Users, Wrench,
} from "lucide-react";
import { Link } from "react-router";
import { featureKeysFor } from "@/shared/lib/featureRoutes";
import {
  SLEEK_TITLE, SleekCard,
} from "./DashboardListCard";

type QuickAction = {
  title: string;
  description: string;
  linkLabel: string;
  href: string;
  icon: LucideIcon;
};

const QUICK_ACTIONS: QuickAction[] = [
  {
    title: "Manage Jobs", description: "Create, dispatch and track jobs.", linkLabel: "Open jobs", href: "/jobs", icon: Package,
  },
  {
    title: "My Vehicles", description: "View vehicles, fleets, trips and maintenance.", linkLabel: "Open vehicles", href: "/fleet", icon: Truck,
  },
  {
    title: "My Drivers", description: "Manage drivers, groups and violations.", linkLabel: "Open drivers", href: "/drivers", icon: Users,
  },
  {
    title: "My Devices", description: "Track devices and request new hardware.", linkLabel: "Open devices", href: "/devices", icon: Cpu,
  },
  {
    title: "Live Tracking", description: "See where your vehicles are right now.", linkLabel: "Open map", href: "/map", icon: MapPin,
  },
];

// The design app's owner-operator overview: no jobs or drivers of their own.
const OWNER_OPERATOR_QUICK_ACTIONS: QuickAction[] = [
  {
    title: "My Vehicles", description: "View vehicles, trips, fuel and maintenance.", linkLabel: "Open vehicles", href: "/fleet", icon: Truck,
  },
  {
    title: "My Devices", description: "Track devices and request new hardware.", linkLabel: "Open devices", href: "/devices", icon: Cpu,
  },
  {
    title: "Live Tracking", description: "See where your vehicles are right now.", linkLabel: "Open map", href: "/map", icon: MapPin,
  },
  {
    title: "Maintenance", description: "Schedule and review vehicle services.", linkLabel: "Open maintenance", href: "/fleet/maintenance", icon: Wrench,
  },
  {
    title: "M2M IoT Bundles", description: "View data bundles for your tracking devices.", linkLabel: "Open bundles", href: "/data-bundles", icon: Smartphone,
  },
  {
    title: "Billing", description: "Review your balance and payment history.", linkLabel: "Open billing", href: "/subscription", icon: CreditCard,
  },
  {
    title: "Reports", description: "Review your vehicles’ activity and usage.", linkLabel: "Open reports", href: "/reports", icon: FileChartColumnIncreasing,
  },
  {
    title: "Settings", description: "Update your profile and preferences.", linkLabel: "Open settings", href: "/settings", icon: Settings,
  },
];

export function QuickActionsCard({ ownerOperator = false }: { ownerOperator?: boolean }) {
  const { isEnabled } = useFeatures();
  const actions = (ownerOperator ? OWNER_OPERATOR_QUICK_ACTIONS : QUICK_ACTIONS)
    .filter(action => featureKeysFor(action.href).every(isEnabled));
  if (actions.length === 0)
    return null;
  return (
    <SleekCard>
      <div className="flex flex-col space-y-1.5 p-6 pb-3">
        <h3 className={SLEEK_TITLE}>Quick Actions</h3>
        <p className="text-sm text-muted-foreground">Jump into common workflows</p>
      </div>
      <div className="p-6 pt-0">
        <div className="flex gap-3 overflow-x-auto pb-2 -mb-2 snap-x snap-mandatory [scrollbar-width:thin]">
          {actions.map(action => (
            <Link
              key={action.href}
              to={action.href}
              className="group text-left rounded-lg border border-border bg-card p-4 transition-colors hover:border-primary/50 hover:bg-muted/30 shrink-0 w-[260px] snap-start"
            >
              <div className="flex items-start gap-3">
                <div className="h-9 w-9 rounded-md bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <action.icon className="h-5 w-5 text-primary" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium">{action.title}</p>
                  <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{action.description}</p>
                  <span className="text-xs text-primary mt-2 inline-flex items-center gap-1 group-hover:underline">
                    {action.linkLabel}
                    {" "}
                    <ChevronRight className="h-3 w-3" />
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </SleekCard>
  );
}
