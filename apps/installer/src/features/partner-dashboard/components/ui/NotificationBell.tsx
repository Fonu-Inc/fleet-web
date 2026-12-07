import type { DemoNotification } from "@/features/partner-dashboard/utils/demoNotifications";
import { formatRelative } from "@truckmoov/app-core/utils/time-utils";
import {
  Bell, CheckCheck, Trash2,
} from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/shadcn/button";
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/shadcn/popover";
import { ScrollArea } from "@/components/shadcn/scroll-area";
import { TooltipWrapper } from "@/components/shadcn/tooltip-wrapper";
import { DEMO_NOTIFICATIONS } from "@/features/partner-dashboard/utils/demoNotifications";
import { ToneBadge } from "@/shared/components/ui/ToneBadge";

const SEVERITY_CLASSES: Record<DemoNotification["severity"], string> = {
  error: "bg-destructive/10 text-destructive border-destructive/30",
  warning: "bg-warning/10 text-warning border-warning/30",
  success: "bg-success/10 text-success border-success/30",
  info: "bg-primary/10 text-primary border-primary/30",
};

const TYPE_ICONS: Partial<Record<DemoNotification["type"], string>> = {
  security: "🛡️",
  alert: "⚠️",
  payment: "💳",
  tenant_created: "🏢",
  device_provisioned: "📡",
  sim_activated: "📱",
};

/** The design app's notification center. Read and cleared state is local to the tab. */
export function NotificationBell() {
  const [
    items,
    setItems,
  ] = useState(DEMO_NOTIFICATIONS);
  const unread = items.filter(n => !n.read).length;

  const markAsRead = (id: string) => setItems(list => list.map(n => (n.id === id ? {
    ...n, read: true,
  } : n)));

  return (
    <Popover>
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
                onClick={() => setItems(list => list.map(n => ({
                  ...n, read: true,
                })))}
              >
                <CheckCheck className="h-4 w-4" />
              </Button>
            </TooltipWrapper>
            <TooltipWrapper content="Clear all notifications">
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => setItems([])}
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
                </div>
              )
            : (
                <div className="divide-y">
                  {items.map(n => (
                    <div
                      key={n.id}
                      className={`p-4 hover:bg-muted/50 transition-colors cursor-pointer ${n.read ? "" : "bg-muted/30"}`}
                      onClick={() => markAsRead(n.id)}
                    >
                      <div className="flex gap-3">
                        <span className="text-lg">{TYPE_ICONS[n.type] ?? "ℹ️"}</span>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-medium text-sm truncate">{n.title}</p>
                            {!n.read && <div className="h-2 w-2 rounded-full bg-primary flex-shrink-0" />}
                          </div>
                          <p className="text-sm text-muted-foreground line-clamp-2 mt-1">{n.message}</p>
                          <div className="flex items-center gap-2 mt-2">
                            <ToneBadge className={`text-xs ${SEVERITY_CLASSES[n.severity]}`}>{n.severity}</ToneBadge>
                            <span className="text-xs text-muted-foreground">{formatRelative(n.timestamp)}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}
