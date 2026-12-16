import type { TenantPermission } from "@truckmoov/api/auth/organization-roles";

/** One area of the permission catalogue: `tenant.<resource>.read` and `.manage`. */
export type PermissionArea = {
  resource: string;
  label: string;
  readKey: string | null;
  manageKey: string | null;
};

export type Access = "full" | "read" | "none";

/** A column in the matrix: a predefined or custom role and the keys it grants. */
export type MatrixRole = {
  key: string;
  label: string;
  permissions: Set<string>;
};

const PREFIX = /^(?:See|Change): /;

/** Where an area shows up, for areas with no page of the same name. */
export const AREA_WHERE: Record<string, string> = {
  wallet: "On M2M IoT Bundles: the one wallet for bundles and messages",
  messaging: "Messaging Center, WhatsApp Setup and messaging a driver from Drivers",
};

/** Groups the catalogue's read/manage pairs into one area each, in catalogue order. */
export function permissionAreas(permissions: TenantPermission[]): PermissionArea[] {
  const areas = new Map<string, PermissionArea>();
  for (const permission of permissions) {
    const [
      ,
      resource,
      action,
    ] = permission.key.split(".");
    if (!resource || (action !== "read" && action !== "manage"))
      continue;
    const area = areas.get(resource) ?? {
      resource, label: permission.description.replace(
        PREFIX,
        "",
      ), readKey: null, manageKey: null,
    };
    if (action === "read")
      area.readKey = permission.key;
    else area.manageKey = permission.key;
    areas.set(
      resource,
      area,
    );
  }
  return [...areas.values()];
}

export function accessFor(granted: Set<string>, area: PermissionArea): Access {
  if (area.manageKey && granted.has(area.manageKey))
    return "full";
  if (area.readKey && granted.has(area.readKey))
    return "read";
  return "none";
}
