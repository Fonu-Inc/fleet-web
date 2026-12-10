import { Loader2 } from "lucide-react";
import {
  Navigate, NavLink, Outlet, useLocation,
} from "react-router";
import { useSupportAccess } from "@/features/help/hooks/useSupportAccess";
import { HELP_TABS } from "@/features/help/utils/helpNav";
import { cn } from "@/lib/utils";

export function HelpLayout() {
  const {
    isLoading, canView, canManage,
  } = useSupportAccess();
  const { pathname } = useLocation();

  if (isLoading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }
  const tabs = HELP_TABS.filter(tab => (tab.requiresManage ? canManage : canView));
  if (!tabs.some(tab => tab.to === pathname.replace(
    /\/$/,
    "",
  ))) {
    return (
      <Navigate
        to={tabs[0]?.to ?? "/not-authorized"}
        replace
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* The design app's centred pill TabsList; each tab is a route. */}
      <div className="flex justify-center">
        <nav
          aria-label="Help sections"
          className="inline-flex h-10 items-center justify-center rounded-xl bg-secondary/60 p-1 text-muted-foreground"
        >
          {tabs.map(tab => (
            <NavLink
              key={tab.to}
              to={tab.to}
              end
              className={({ isActive }) => cn(
                "inline-flex items-center justify-center whitespace-nowrap rounded-lg px-3.5 py-1.5 text-sm font-medium ring-offset-background transition-all duration-150",
                "hover:text-foreground/80",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                isActive && "bg-background text-foreground shadow-sm border-b-2 border-primary",
              )}
            >
              {tab.label}
            </NavLink>
          ))}
        </nav>
      </div>

      <Outlet />
    </div>
  );
}
