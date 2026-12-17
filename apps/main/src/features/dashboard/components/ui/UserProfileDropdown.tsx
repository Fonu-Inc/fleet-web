import { useQuery } from "@tanstack/react-query";
import {
  getOrganizationSettingsQueryOptions, getProfileQueryOptions,
} from "@truckmoov/api/auth";
import { getInitials } from "@truckmoov/app-core/utils/general-utils";
import {
  Avatar, AvatarFallback, AvatarImage,
} from "@truckmoov/reusables/components/shadcn/avatar";
import {
  LogOut, Moon, Settings, Sun,
} from "lucide-react";
import { useTheme } from "next-themes";
import { useNavigate } from "react-router";
import { Button } from "@/components/shadcn/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/shadcn/dropdown-menu";
import { useIsOwnerOperatorAccount } from "@/features/auth/hooks/useOrganizationType";
import { useAuthStore } from "@/features/auth/stores/authStore";
import { getRoleLabel } from "@/features/auth/utils/role-label";
import { getRolesForHref } from "@/features/dashboard/utils/sidebarNav";

export function UserProfileDropdown() {
  const {
    user, logout,
  } = useAuthStore();
  const navigate = useNavigate();
  const {
    theme, setTheme,
  } = useTheme();
  const { data: orgSettings } = useQuery(getOrganizationSettingsQueryOptions());
  const { data: profileData } = useQuery(getProfileQueryOptions());
  const individual = useIsOwnerOperatorAccount();
  const profileName = (profileData?.data?.profile as { fullName?: string } | undefined)?.fullName?.trim();
  const fullName = profileName && profileName !== "Owner Operator" ? profileName : undefined;
  const displayName = fullName || user?.email || "Signed in";
  const branding = orgSettings?.data?.branding;
  const logoUrl = branding?.profilePictureUrl;
  const isDark = theme === "dark";
  const toggleTheme = () => setTheme(isDark ? "light" : "dark");
  const canSeeSettings = user?.role
    ? (getRolesForHref("/settings") ?? []).includes(user.role)
    : false;

  const handleLogout = () => {
    logout();
    navigate("/auth");
  };

  const handleSettingsClick = () => {
    navigate("/settings");
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className="h-10 gap-2.5 rounded-full bg-secondary/60 py-1 pl-1.5 pr-4 hover:bg-secondary"
        >
          <Avatar className="h-7 w-7">
            <AvatarImage
              src={logoUrl}
              alt={displayName}
            />
            <AvatarFallback className="bg-primary text-primary-foreground font-bold text-xs">
              {getInitials(fullName || user?.email)}
            </AvatarFallback>
          </Avatar>
          <span className="hidden sm:flex flex-col items-start leading-tight">
            <span className="text-xs font-semibold text-foreground truncate max-w-[140px]">
              {displayName}
            </span>
            {!individual && (
              <span className="text-[10px] text-muted-foreground">
                {getRoleLabel(user?.role)}
              </span>
            )}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        className="w-56 bg-popover border-border"
        align="end"
        forceMount
      >
        <DropdownMenuLabel className="font-normal">
          <div className="flex flex-col space-y-1">
            <p className="text-sm font-medium leading-none truncate">
              {displayName}
            </p>
            {fullName && user?.email && (
              <p className="text-xs leading-none text-muted-foreground truncate">
                {user.email}
              </p>
            )}
            {!individual && (
              <p className="text-xs leading-none text-muted-foreground">
                {getRoleLabel(user?.role)}
              </p>
            )}
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {canSeeSettings && (
          <DropdownMenuItem
            onClick={handleSettingsClick}
            className="cursor-pointer"
          >
            <Settings className="mr-2 h-4 w-4" />
            <span>Settings</span>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          onSelect={(e) => {
            e.preventDefault();
            toggleTheme();
          }}
          className="cursor-pointer"
        >
          {isDark
            ? (
                <Sun className="mr-2 h-4 w-4" />
              )
            : (
                <Moon className="mr-2 h-4 w-4" />
              )}
          <span>{isDark ? "Light mode" : "Dark mode"}</span>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={handleLogout}
          className="cursor-pointer text-destructive focus:text-destructive"
        >
          <LogOut className="mr-2 h-4 w-4" />
          <span>Log out</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
