import {
  ArrowLeft,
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
import { Button } from "@/components/shadcn/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import { Input } from "@/components/shadcn/input";
import { ShortcutTooltip } from "@/components/shadcn/shortcut-tooltip";
import { useSidebarStore } from "@/features/partner-dashboard/stores/sidebarStore";
import { useIsMobile } from "@/shared/hooks/useIsMobile";
import { NotificationBell } from "./NotificationBell";
import { UserProfileDropdown } from "./UserProfileDropdown";

/**
 * The collapse toggle, search, the shortcut sheet, the notification bell and the profile
 * menu. No page title: every page renders its own heading, as in the design app.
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

function isTyping(e: KeyboardEvent) {
  const t = e.target as HTMLElement;
  return t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable;
}

/** The Verification screen puts its way back in the top bar, as in the design app. */
function HeaderLeading() {
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  if (pathname !== "/get-started" || params.get("screen") !== "verification")
    return null;
  return (
    <div className="shrink-0">
      <Button
        asChild
        variant="ghost"
        size="sm"
      >
        <Link to="/get-started">
          <ArrowLeft className="mr-1 h-4 w-4" />
          Back to Get Started
        </Link>
      </Button>
    </div>
  );
}

/**
 * ponytail: device stock is the searchable thing in this portal, so Enter hands the
 * query to the Stock screen, which seeds its search boxes from `?search=`.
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
                placeholder="Search devices..."
                value={value}
                onChange={e => setValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape")
                    close();
                  if (e.key === "Enter" && value.trim()) {
                    navigate(`/inventory?view=stock&search=${encodeURIComponent(value.trim())}`);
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
              shortcut="Ctrl+K"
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

const SHORTCUTS = [
  [
    "Ctrl+K",
    "Search devices",
  ],
  [
    "/",
    "Search devices",
  ],
  [
    "Esc",
    "Close dialog / Cancel",
  ],
  [
    "Shift+?",
    "Show keyboard shortcuts",
  ],
] as const;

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
            <DialogTitle>Keyboard Shortcuts</DialogTitle>
            <DialogDescription>Use these shortcuts to navigate faster</DialogDescription>
          </DialogHeader>
          <div className="space-y-2 pt-2">
            {SHORTCUTS.map(([
              keys,
              label,
            ]) => (
              <div
                key={keys}
                className="flex items-center justify-between py-2 border-b border-border/50 last:border-0"
              >
                <span className="text-sm">{label}</span>
                <kbd className="inline-flex h-6 min-w-[24px] items-center justify-center gap-1 rounded border border-border bg-muted px-2 font-mono text-xs font-medium text-muted-foreground">
                  {keys}
                </kbd>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
