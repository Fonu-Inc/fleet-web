import type { InstallerNotification } from "@truckmoov/api/auth";
import {
  useInstallerNotifications,
  useMarkAllInstallerNotificationsRead,
  useMarkInstallerNotificationRead,
} from "@truckmoov/api/auth";
import { formatRelative } from "@truckmoov/app-core/utils/time-utils";
import {
  ArrowLeft,
  Bell,
  CheckCheck,
  ExternalLink,
  Keyboard,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  X,
} from "lucide-react";
import {
  useEffect,
  useState,
} from "react";
import {
  Link, useLocation, useNavigate, useSearchParams,
} from "react-router";
import { QueryState } from "@/components/QueryState";
import { Button } from "@/components/shadcn/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import { Input } from "@/components/shadcn/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/shadcn/popover";
import { ScrollArea } from "@/components/shadcn/scroll-area";
import { ShortcutTooltip } from "@/components/shadcn/shortcut-tooltip";
import { Skeleton } from "@/components/shadcn/skeleton";
import { TooltipWrapper } from "@/components/shadcn/tooltip-wrapper";
import { useSidebarStore } from "@/features/dashboard/stores/sidebarStore";
import { ToneBadge } from "@/shared/components/ui/ToneBadge";
import { useIsMobile } from "@/shared/hooks/useIsMobile";
import { UserProfileDropdown } from "./UserProfileDropdown";

/**
 * The collapse toggle, job search, the shortcut sheet, the notification bell and the
 * profile menu. No page title: every page renders its own heading, as in the design app.
 */
export function DashboardHeader() {
  const collapsed = useSidebarStore(s => s.collapsed);
  const toggle = useSidebarStore(s => s.toggle);
  const openMobile = useSidebarStore(s => s.openMobile);
  const isMobile = useIsMobile();

  return (
    <header className="sticky top-0 z-30 flex min-h-16 items-center justify-between gap-3 border-b border-border bg-background/98 px-4 py-2 md:px-6 backdrop-blur-sm">
      <div className="flex items-center gap-2 min-w-0">
        <button
          onClick={isMobile ? openMobile : toggle}
          className="shrink-0 rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
          aria-label={isMobile
            ? "Open menu"
            : collapsed ? "Open sidebar" : "Close sidebar"}
        >
          {/* On mobile the drawer is either closed (this button opens it) or
              covers the header — so the icon is always "open" state. */}
          {isMobile || collapsed
            ? <PanelLeftOpen className="h-4 w-4" />
            : <PanelLeftClose className="h-4 w-4" />}
        </button>
        <HeaderLeading />
      </div>

      <div className="flex items-center gap-1.5">
        <HeaderSearch />
        <ShortcutsButton />
        <NotificationBell />
        <UserProfileDropdown />
      </div>
    </header>
  );
}

/** Where a job detail page was opened from, passed as router state (`{ from }`). */
export type JobOrigin = "offers" | "dashboard";

const JOB_BACK: Record<JobOrigin | "installations", {
  label: string;
  to: string;
}> = {
  offers: {
    label: "Back to Offers",
    to: "/jobs?tab=offers",
  },
  dashboard: {
    label: "Back to Dashboard",
    to: "/",
  },
  installations: {
    label: "Back to Installations",
    to: "/jobs",
  },
};

/** The top bar's way back, as in the design app: Verification and job detail pages. */
function HeaderLeading() {
  const {
    pathname, state,
  } = useLocation();
  const [params] = useSearchParams();
  let back: {
    label: string;
    to: string;
  } | null = null;
  if (pathname === "/get-started" && params.get("screen") === "verification") {
    back = {
      label: "Back to Get Started",
      to: "/get-started",
    };
  }
  else if (pathname.startsWith("/jobs/")) {
    const from = (state as { from?: JobOrigin } | null)?.from;
    back = JOB_BACK[from ?? "installations"];
  }
  if (!back)
    return null;
  return (
    <div className="shrink-0">
      <Button
        asChild
        variant="ghost"
        size="sm"
      >
        <Link to={back.to}>
          <ArrowLeft className="mr-1 h-4 w-4" />
          {back.label}
        </Link>
      </Button>
    </div>
  );
}

const IS_MAC = typeof navigator !== "undefined" && navigator.platform.toUpperCase().includes("MAC");

/** A shortcut as the design app prints it: "Ctrl+K" here, "⌘K" on a Mac. */
function shortcutLabel(key: string, mods: {
  ctrl?: boolean;
  shift?: boolean;
} = {}) {
  const parts = [
    ...(mods.ctrl ? [IS_MAC ? "⌘" : "Ctrl"] : []),
    ...(mods.shift ? [IS_MAC ? "⇧" : "Shift"] : []),
    key === "Escape" ? "Esc" : key.toUpperCase(),
  ];
  return parts.join(IS_MAC ? "" : "+");
}

const SEARCH_SHORTCUT = shortcutLabel(
  "k",
  { ctrl: true },
);

function isTyping(e: KeyboardEvent) {
  const t = e.target as HTMLElement;
  return t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable;
}

/**
 * The design app's search box ("Search...", Ctrl+K or `/`, Esc closes). ponytail: the design's
 * Enter does nothing; here it hands the query to /jobs (JobsPage seeds its search box from
 * `?search=`), since jobs are the searchable thing in this portal.
 */
function HeaderSearch() {
  const navigate = useNavigate();
  const [
    open,
    setOpen,
  ] = useState(false);
  const [
    value,
    setValue,
  ] = useState("");

  useEffect(
    () => {
      const onKey = (e: KeyboardEvent) => {
        if (isTyping(e))
          return;
        if ((e.key === "k" && (e.ctrlKey || e.metaKey)) || e.key === "/") {
          e.preventDefault();
          setOpen(true);
        }
      };
      window.addEventListener(
        "keydown",
        onKey,
      );
      return () => window.removeEventListener(
        "keydown",
        onKey,
      );
    },
    [],
  );

  const close = () => {
    setOpen(false);
    setValue("");
  };

  return (
    <div className="hidden md:flex items-center">
      {open
        ? (
            <div className="relative animate-in fade-in slide-in-from-right-2 duration-150">
              <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                autoFocus
                placeholder="Search..."
                value={value}
                onChange={e => setValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape")
                    close();
                  if (e.key === "Enter" && value.trim()) {
                    navigate(`/jobs?search=${encodeURIComponent(value.trim())}`);
                    close();
                  }
                }}
                className="w-64 h-8 bg-secondary/50 border-border/50 pl-8 pr-8 text-sm focus:bg-background focus:border-primary/50"
              />
              <button
                onClick={close}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                aria-label="Close search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )
        : (
            <ShortcutTooltip
              content="Search"
              shortcut={SEARCH_SHORTCUT}
            >
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-muted-foreground hover:text-foreground"
                onClick={() => setOpen(true)}
                aria-label="Search"
              >
                <Search className="h-4 w-4" />
              </Button>
            </ShortcutTooltip>
          )}
    </div>
  );
}

/** The design app's shortcut sheet, grouped by category in this order. */
const SHORTCUT_GROUPS = [
  {
    category: "Navigation",
    items: [
      {
        keys: SEARCH_SHORTCUT,
        description: "Open search",
      },
      {
        keys: "/",
        description: "Focus search field",
      },
    ],
  },
  {
    category: "Actions",
    items: [
      {
        keys: shortcutLabel(
          "r",
          {
            ctrl: true,
            shift: true,
          },
        ),
        description: "Refresh data",
      },
      {
        keys: shortcutLabel(
          "n",
          { ctrl: true },
        ),
        description: "Create new item",
      },
    ],
  },
  {
    category: "General",
    items: [
      {
        keys: shortcutLabel("Escape"),
        description: "Close dialog / Cancel",
      },
      {
        keys: shortcutLabel(
          "?",
          { shift: true },
        ),
        description: "Show keyboard shortcuts",
      },
    ],
  },
];

function ShortcutsButton() {
  const [
    open,
    setOpen,
  ] = useState(false);

  useEffect(
    () => {
      const onKey = (e: KeyboardEvent) => {
        if (!isTyping(e) && e.shiftKey && e.key === "?") {
          e.preventDefault();
          setOpen(true);
        }
      };
      window.addEventListener(
        "keydown",
        onKey,
      );
      return () => window.removeEventListener(
        "keydown",
        onKey,
      );
    },
    [],
  );

  return (
    <>
      <ShortcutTooltip
        content="Keyboard shortcuts"
        shortcut="Shift + ?"
      >
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 text-muted-foreground hover:text-foreground"
          onClick={() => setOpen(true)}
          aria-label="Keyboard shortcuts"
        >
          <Keyboard className="h-4 w-4" />
        </Button>
      </ShortcutTooltip>
      <Dialog
        open={open}
        onOpenChange={setOpen}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">⌨️ Keyboard Shortcuts</DialogTitle>
            <DialogDescription>Use these shortcuts to navigate faster</DialogDescription>
          </DialogHeader>
          <div className="space-y-6 pt-4">
            {SHORTCUT_GROUPS.map(group => (
              <div key={group.category}>
                <h4 className="text-sm font-medium text-muted-foreground mb-3">{group.category}</h4>
                <div className="space-y-2">
                  {group.items.map(item => (
                    <div
                      key={item.description}
                      className="flex items-center justify-between py-2 border-b border-border/50 last:border-0"
                    >
                      <span className="text-sm">{item.description}</span>
                      <kbd className="inline-flex h-6 min-w-[24px] items-center justify-center gap-1 rounded border border-border bg-muted px-2 font-mono text-xs font-medium text-muted-foreground">
                        {item.keys}
                      </kbd>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground text-center pt-2">
            Press
            {" "}
            <kbd className="inline-flex h-5 items-center rounded border border-border bg-muted px-1.5 font-mono text-[10px]">Esc</kbd>
            {" "}
            to close
          </p>
        </DialogContent>
      </Dialog>
    </>
  );
}

/**
 * The design app's installer notification bell: every update, newest first, in a scrolling
 * list (GET /auth/installer/notifications). A click marks it read and opens its job, or
 * Installations when it has none. The design has no notifications page: its
 * /installer/notifications redirects to the dashboard.
 */
function NotificationBell() {
  const navigate = useNavigate();
  const [
    open,
    setOpen,
  ] = useState(false);
  const notifications = useInstallerNotifications();
  const markRead = useMarkInstallerNotificationRead();
  const markAllRead = useMarkAllInstallerNotificationsRead();
  const page = notifications.data?.data;
  const items = page?.items ?? [];
  const unread = page?.unreadCount ?? 0;

  function openNotification(n: InstallerNotification) {
    if (!n.read)
      markRead.mutate({ id: n.id });
    setOpen(false);
    navigate(n.jobId ? `/jobs/${n.jobId}` : "/jobs");
  }

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
    >
      <TooltipWrapper content="Installer notifications">
        <PopoverTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="relative h-9 w-9"
            aria-label="Installer notifications"
          >
            <Bell className="h-4 w-4" />
            {unread > 0 && <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-destructive ring-2 ring-background" />}
          </Button>
        </PopoverTrigger>
      </TooltipWrapper>
      <PopoverContent
        className="w-[min(24rem,calc(100vw-1rem))] p-0"
        align="end"
      >
        <div className="flex items-center justify-between border-b p-4">
          <div className="flex items-center gap-2">
            <span className="font-semibold">Notifications</span>
            {unread > 0 && (
              <ToneBadge variant="secondary">
                {unread}
                {" "}
                new
              </ToneBadge>
            )}
          </div>
          <TooltipWrapper content="Mark all as read">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              disabled={unread === 0 || markAllRead.isPending}
              onClick={() => markAllRead.mutate()}
              aria-label="Mark all as read"
            >
              <CheckCheck className="h-4 w-4" />
            </Button>
          </TooltipWrapper>
        </div>
        <ScrollArea className="h-[390px]">
          <QueryState
            query={notifications}
            errorMessage="Unable to load notifications."
            skeleton={(
              <div className="space-y-2 p-4">
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </div>
            )}
          >
            {items.length === 0
              ? <div className="p-10 text-center text-sm text-muted-foreground">No operational updates yet.</div>
              : (
                  <div className="divide-y">
                    {items.map(n => (
                      <button
                        key={n.id}
                        type="button"
                        className="flex w-full gap-3 p-4 text-left transition-colors hover:bg-muted/50"
                        onClick={() => openNotification(n)}
                      >
                        <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${n.read ? "bg-muted" : "bg-primary"}`} />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-start justify-between gap-2">
                            <span className="text-sm font-medium">{n.title}</span>
                            {n.jobId && <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />}
                          </span>
                          <span className="mt-1 block text-xs text-muted-foreground">{n.body}</span>
                          <span className="mt-2 block text-[11px] text-muted-foreground">{formatRelative(n.createdAt)}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                )}
          </QueryState>
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}
