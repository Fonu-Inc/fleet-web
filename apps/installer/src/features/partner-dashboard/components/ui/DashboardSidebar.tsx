import type { SidebarNavItem } from "@/features/partner-dashboard/utils/sidebarNav";
import { canSeeOrgCard } from "@truckmoov/api/auth";
import mtnLogoDark from "@truckmoov/reusables/assets/mtn-logo-dark.svg";
import {
  LogOut,
  Truck,
} from "lucide-react";
import {
  memo, useEffect,
} from "react";
import {
  NavLink, useLocation,
} from "react-router";
import defaultLogo from "@/assets/company-logo.png";
import {
  Sheet,
  SheetContent,
  SheetTitle,
} from "@/components/shadcn/sheet";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/shadcn/tooltip";
import { useSidebarStore } from "@/features/partner-dashboard/stores/sidebarStore";
import { getEntriesForRole } from "@/features/partner-dashboard/utils/sidebarNav";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/shared/hooks/useIsMobile";
import { useKycSubmitted } from "@/shared/hooks/useKycSubmitted";
import { useOnboardingStore } from "@/shared/stores/partnerOnboardingStore";
import { usePartnerProfileStore } from "@/shared/stores/partnerProfileStore";
import {
  isOpenDuringSetup, SETUP_PENDING_HINT,
} from "@/shared/utils/setup";
import { useAuthStore } from "@/stores/authStore";

/**
 * Row classes are module constants. The left rail is always present as
 * `border-transparent` and only changes colour, so a navigation is a repaint, not a layout pass.
 * Idle rows render as the design's `px-3`: 2px rail + 10px padding.
 */
const ROW = "flex items-center gap-3 rounded-md border-l-2 border-transparent py-2.5 pl-[10px] pr-3 text-sm font-medium transition-all duration-150";
const ROW_ACTIVE = "border-primary bg-primary/10 text-primary";
const ROW_IDLE = "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground";
const ICON = "h-[18px] w-[18px] shrink-0";
const FOOTER_ROW = "flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors";

function NavRowBase({
  item, collapsed, locked,
}: {
  item: SidebarNavItem;
  collapsed: boolean;
  locked: boolean;
}) {
  const Icon = item.icon;

  if (locked) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <div
            role="link"
            aria-disabled="true"
            tabIndex={0}
            className={cn(
              ROW,
              "cursor-not-allowed text-sidebar-foreground/40",
            )}
          >
            <Icon className={ICON} />
            {!collapsed && <span className="flex-1">{item.label}</span>}
          </div>
        </TooltipTrigger>
        <TooltipContent side="right">
          {collapsed ? `${item.label}: ${SETUP_PENDING_HINT}` : SETUP_PENDING_HINT}
        </TooltipContent>
      </Tooltip>
    );
  }

  const row = (
    <NavLink
      to={item.href}
      end
      className={({ isActive }) => cn(
        ROW,
        isActive ? ROW_ACTIVE : ROW_IDLE,
      )}
    >
      <Icon className={ICON} />
      {!collapsed && <span className="flex-1">{item.label}</span>}
    </NavLink>
  );

  if (!collapsed)
    return row;

  return (
    <Tooltip>
      {/* `asChild` would stringify NavLink's className function, so the Slot clones a span. */}
      <TooltipTrigger asChild><span className="block">{row}</span></TooltipTrigger>
      <TooltipContent side="right">{item.label}</TooltipContent>
    </Tooltip>
  );
}

const NavRow = memo(NavRowBase);

/** Logo, partner identity, entries, footer. Rendered in the desktop aside or the mobile Sheet. */
function SidebarBody({
  collapsed,
  locked,
  navItems,
  onLogout,
}: {
  collapsed: boolean;
  locked: boolean;
  navItems: SidebarNavItem[];
  onLogout: () => void;
}) {
  const role = useAuthStore(s => s.user?.role);
  const organizationName = usePartnerProfileStore(s => s.profile.organizationName);
  const companyLogo = usePartnerProfileStore(s => s.companyLogo);
  return (
    <>
      <div className="flex min-h-16 items-center border-b border-sidebar-border px-4 py-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary shadow-mtn">
            <Truck className="h-5 w-5 text-primary-foreground" />
          </div>
          {!collapsed && (
            <div className="flex flex-col min-w-0">
              <span className="text-base font-bold text-sidebar-foreground truncate leading-tight">
                FleetPro
                {" "}
                <span className="text-primary">Enterprise</span>
              </span>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="text-[9px] font-medium uppercase tracking-wider text-sidebar-foreground/50">
                  Powered by
                </span>
                <img
                  src={mtnLogoDark}
                  alt="MTN"
                  className="h-3.5 w-auto dark:brightness-0 dark:invert"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {!collapsed && canSeeOrgCard(role) && (
        <div className="mx-3 mt-3 flex items-center gap-3 rounded-2xl border border-sidebar-border bg-sidebar-accent/40 px-3 py-2.5">
          <img
            src={companyLogo ?? defaultLogo}
            alt={organizationName}
            width={40}
            height={40}
            className="h-10 w-10 shrink-0 rounded-full object-cover bg-background ring-2 ring-primary/60"
          />
          <div className="flex-1 min-w-0">
            <p className="truncate text-sm font-semibold text-sidebar-foreground">{organizationName}</p>
            <p className="truncate text-[10px] font-medium text-primary uppercase tracking-wide">Device Partner</p>
          </div>
        </div>
      )}

      <nav className="flex flex-1 flex-col space-y-0.5 overflow-y-auto p-3">
        {navItems.map(entry => (
          <NavRow
            key={entry.href}
            item={entry}
            collapsed={collapsed}
            locked={locked && !isOpenDuringSetup(entry.href)}
          />
        ))}
      </nav>

      <div className="border-t border-sidebar-border p-3">
        <div className="space-y-0.5">
          <FooterRow
            collapsed={collapsed}
            label="Sign Out"
          >
            <button
              onClick={onLogout}
              className={cn(
                FOOTER_ROW,
                "text-destructive/80 hover:bg-destructive/10 hover:text-destructive",
              )}
            >
              <LogOut className={ICON} />
              {!collapsed && <span>Sign Out</span>}
            </button>
          </FooterRow>
        </div>
      </div>
    </>
  );
}

/**
 * `memo` with no props: DashboardLayout re-rendering on navigation stops here. Below `md`
 * the aside becomes a left Sheet opened from the header, closed on every route change.
 */
function DashboardSidebarBase() {
  const role = useAuthStore(s => s.user?.role);
  const logout = useAuthStore(s => s.logout);
  const onboardingOpen = useOnboardingStore(s => !s.retired);
  const locked = useKycSubmitted() === false;
  const collapsed = useSidebarStore(s => s.collapsed);
  const mobileOpen = useSidebarStore(s => s.mobileOpen);
  const closeMobile = useSidebarStore(s => s.closeMobile);
  const isMobile = useIsMobile();
  const { pathname } = useLocation();

  const navItems = role ? getEntriesForRole(
    role,
    onboardingOpen || locked,
  ) : [];

  useEffect(
    () => {
      if (isMobile && mobileOpen)
        closeMobile();
    },
    [pathname],
  );

  if (isMobile) {
    return (
      <Sheet
        open={mobileOpen}
        onOpenChange={o => (o ? undefined : closeMobile())}
      >
        <SheetContent
          side="left"
          className="w-64 border-r border-sidebar-border bg-sidebar p-0 [&>button]:text-sidebar-foreground"
        >
          <SheetTitle className="sr-only">Navigation menu</SheetTitle>
          <TooltipProvider delayDuration={300}>
            <div className="flex h-full flex-col">
              <SidebarBody
                collapsed={false}
                locked={locked}
                navItems={navItems}
                onLogout={logout}
              />
            </div>
          </TooltipProvider>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <TooltipProvider delayDuration={300}>
      <aside
        className={cn(
          "fixed left-0 top-0 z-40 flex h-screen flex-col border-r border-sidebar-border bg-sidebar transition-all duration-300",
          collapsed ? "w-20" : "w-64",
        )}
      >
        <SidebarBody
          collapsed={collapsed}
          locked={locked}
          navItems={navItems}
          onLogout={logout}
        />
      </aside>
    </TooltipProvider>
  );
}

export const DashboardSidebar = memo(DashboardSidebarBase);

function FooterRow({
  collapsed, label, children,
}: {
  collapsed: boolean;
  label: string;
  children: React.ReactNode;
}) {
  if (!collapsed)
    return children;

  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  );
}
