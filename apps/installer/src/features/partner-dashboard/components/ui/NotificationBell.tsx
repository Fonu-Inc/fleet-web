import type { PartnerNotification } from "@truckmoov/api/auth/device-partner";
import { useQuery } from "@tanstack/react-query";
import {
  partnerNotificationsQueryOptions, useReadAllPartnerNotifications, useReadPartnerNotification,
} from "@truckmoov/api/auth/device-partner";
import { formatRelative } from "@truckmoov/app-core/utils/time-utils";
import {
  Bell, CheckCheck, Trash2,
} from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { Button } from "@/components/shadcn/button";
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/shadcn/popover";
import { ScrollArea } from "@/components/shadcn/scroll-area";
import { TooltipWrapper } from "@/components/shadcn/tooltip-wrapper";
import { ToneBadge } from "@/shared/components/ui/ToneBadge";

type Severity = "error" | "warning" | "success" | "info";

const SEVERITY_CLASSES: Record<Severity, string> = {
  error: "bg-destructive/10 text-destructive border-destructive/30",
  warning: "bg-warning/10 text-warning border-warning/30",
  success: "bg-success/10 text-success border-success/30",
  info: "bg-primary/10 text-primary border-primary/30",
};

const TYPES: Record<string, {
  icon: string; severity: Severity; label: string;
}> = {
  model_approved: {
    icon: "✅", severity: "success", label: "Model",
  },
  model_rejected: {
    icon: "⛔", severity: "error", label: "Model",
  },
  out_of_stock: {
    icon: "📦", severity: "warning", label: "Stock",
  },
  waitlist: {
    icon: "⏳", severity: "warning", label: "Waitlist",
  },
  installation_created: {
    icon: "🛠️", severity: "info", label: "Installation",
  },
  installation_completed: {
    icon: "✅", severity: "success", label: "Installation",
  },
  installation_issue: {
    icon: "⚠️", severity: "error", label: "Issue",
  },
  installation_attention: {
    icon: "⚠️", severity: "warning", label: "Attention",
  },
  installer_verified: {
    icon: "🪪", severity: "success", label: "Installer",
  },
  offer_rejected: {
    icon: "↩️", severity: "warning", label: "Offer",
  },
  support_reply: {
    icon: "💬", severity: "info", label: "Support",
  },
  support_closed: {
    icon: "💬", severity: "success", label: "Support",
  },
};
function typeOf(n: PartnerNotification) {
  return TYPES[n.type] ?? {
    icon: "ℹ️", severity: "info" as const, label: "Update",
  };
}

/** The partner's notifications from the last 90 days, as chosen in Settings > Notifications. */
export function NotificationBell() {
  const navigate = useNavigate();
  const [
    open,
    setOpen,
  ] = useState(false);
  const [
    unreadOnly,
    setUnreadOnly,
  ] = useState(false);
  const { data } = useQuery(partnerNotificationsQueryOptions({
    unread: unreadOnly || undefined, limit: 50,
  }));
  const readOne = useReadPartnerNotification();
  const readAll = useReadAllPartnerNotifications();
  const items = data?.items ?? [];
  const unread = data?.unread ?? 0;

  const openItem = (n: PartnerNotification) => {
    if (!n.read)
      readOne.mutate(n.id);
    setOpen(false);
    navigate(n.href);
  };

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
    >
      <TooltipWrapper content="Notifications">
        <PopoverTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="relative"
          >
            <Bell className="h-5 w-5" />
            {unread > 0 && (
              <span
                className="absolute top-1 right-1 h-2 w-2 rounded-full bg-destructive ring-2 ring-background"
                aria-label={`${unread} unread notifications`}
              />
            )}
          </Button>
        </PopoverTrigger>
      </TooltipWrapper>
      <PopoverContent
        className="w-96 p-0"
        align="end"
      >
        <div className="flex items-center justify-between p-4 border-b">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4" />
            <span className="font-semibold">Notifications</span>
            {unread > 0 && (
              <ToneBadge
                variant="secondary"
                className="text-xs"
              >
                {unread}
                {" "}
                new
              </ToneBadge>
            )}
          </div>
          <div className="flex items-center gap-1">
            <TooltipWrapper content="Mark all as read">
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                disabled={!unread || readAll.isPending}
                onClick={() => readAll.mutate(undefined)}
              >
                <CheckCheck className="h-4 w-4" />
              </Button>
            </TooltipWrapper>
            <TooltipWrapper content="Clear all notifications">
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                disabled={readAll.isPending}
                onClick={() => readAll.mutate(
                  undefined,
                  { onSuccess: () => setUnreadOnly(true) },
                )}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </TooltipWrapper>
          </div>
        </div>
        <ScrollArea className="h-[400px]">
          {items.length === 0
            ? (
                <div className="p-8 text-center text-muted-foreground">
                  <Bell className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p>No notifications</p>
                  {unreadOnly && (
                    <Button
                      variant="link"
                      size="sm"
                      onClick={() => setUnreadOnly(false)}
                    >
                      Show earlier notifications
                    </Button>
                  )}
                </div>
              )
            : (
                <div className="divide-y">
                  {items.map((n) => {
                    const type = typeOf(n);
                    return (
                      <button
                        type="button"
                        key={n.id}
                        className={`block w-full p-4 text-left hover:bg-muted/50 transition-colors ${n.read ? "" : "bg-muted/30"}`}
                        onClick={() => openItem(n)}
                      >
                        <div className="flex gap-3">
                          <span className="text-lg">{type.icon}</span>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <p className="font-medium text-sm truncate">{n.title}</p>
                              {!n.read && <div className="h-2 w-2 rounded-full bg-primary flex-shrink-0" />}
                            </div>
                            <p className="text-sm text-muted-foreground line-clamp-2 mt-1">{n.message}</p>
                            <div className="flex items-center gap-2 mt-2">
                              <ToneBadge className={`text-xs ${SEVERITY_CLASSES[type.severity]}`}>{type.label}</ToneBadge>
                              <span className="text-xs text-muted-foreground">{formatRelative(n.createdAt)}</span>
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}
