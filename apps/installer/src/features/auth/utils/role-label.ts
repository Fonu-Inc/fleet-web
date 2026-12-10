import type { UserRole } from "@truckmoov/api/auth";

/** Human labels for the two roles that sign in to the installer portal. */
export const ROLE_LABELS: Partial<Record<UserRole, string>> = {
  INSTALLER: "Installer",
  DEVICE_PARTNER: "Device Partner",
};

/**
 * ponytail: only the portal's two roles are mapped — snake_case → Title Case
 * covers anything else the backend hands us.
 */
function titleCase(role: string): string {
  return role
    .toLowerCase()
    .split("_")
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

/**
 * Label for a backend role. Takes `string` rather than `UserRole` because every
 * call site holds `user?.role` off the auth store, which is optional.
 */
export function getRoleLabel(role?: string | null, fallback = "Administrator"): string {
  if (!role)
    return fallback;
  return ROLE_LABELS[role as UserRole] ?? titleCase(role);
}
