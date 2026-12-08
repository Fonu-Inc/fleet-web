import { useInstallerProfile } from "@truckmoov/api/auth";
import {
  LogOut,
  Moon,
  Settings,
  Sun,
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
import { useAuthStore } from "@/stores/authStore";

/** First and last word's initials ("Tunde Akinwale" → "TA"), as the design app shows them. */
function firstLastInitials(name: string) {
  const words = name.split(/\s+/).filter(Boolean);
  if (!words.length)
    return "U";
  return `${words[0][0]}${words.length > 1 ? words[words.length - 1][0] : ""}`.toUpperCase();
}

const ROLE_LABEL = "Installer";

/**
 * The design app's profile menu. The name and photo come from the installer profile, the
 * same cache the Settings page writes to, so a saved name or photo shows here at once.
 */
export function UserProfileDropdown() {
  const email = useAuthStore(s => s.user?.email);
  const logout = useAuthStore(s => s.logout);
  const navigate = useNavigate();
  const {
    theme,
    setTheme,
  } = useTheme();
  const isDark = theme === "dark";
  const personal = useInstallerProfile().data?.data.personal;
  const name = (personal && `${personal.firstName} ${personal.lastName}`.trim()) || "User";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className="h-10 gap-2.5 rounded-full bg-secondary/60 py-1 pl-1.5 pr-4 hover:bg-secondary"
        >
          {personal?.photoUrl
            ? (
                <img
                  src={personal.photoUrl}
                  alt="Profile picture"
                  width={28}
                  height={28}
                  className="h-7 w-7 rounded-full object-cover"
                />
              )
            : (
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-primary-foreground font-bold text-xs">
                  {firstLastInitials(name)}
                </span>
              )}
          <span className="hidden sm:flex flex-col items-start leading-tight">
            <span className="text-xs font-semibold text-foreground truncate max-w-[140px]">{name}</span>
            <span className="text-[10px] font-medium text-primary truncate max-w-[140px]">{ROLE_LABEL}</span>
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
            <p className="text-sm font-medium leading-none">{name}</p>
            <p className="text-xs leading-none text-muted-foreground">{email || "user@example.com"}</p>
            <p className="text-xs leading-none text-muted-foreground mt-1">{ROLE_LABEL}</p>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={() => navigate("/settings")}
          className="cursor-pointer"
        >
          <Settings className="mr-2 h-4 w-4" />
          <span>Settings</span>
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={(e) => {
            e.preventDefault();
            setTheme(isDark ? "light" : "dark");
          }}
          className="cursor-pointer"
        >
          {isDark ? <Sun className="mr-2 h-4 w-4" /> : <Moon className="mr-2 h-4 w-4" />}
          <span>{isDark ? "Light mode" : "Dark mode"}</span>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={async () => {
            await logout();
            navigate("/auth");
          }}
          className="cursor-pointer text-destructive focus:text-destructive"
        >
          <LogOut className="mr-2 h-4 w-4" />
          <span>Log out</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
