/**
 * Back-office personas: Order Management and Customer Support Partner.
 *
 * A user holding the ORDER_MANAGER or CUSTOMER_SUPPORT_PARTNER role always gets
 * that persona, and the API scopes their data. A Platform Admin can also preview
 * a persona from Quick Demo Access; that choice lives in sessionStorage.
 */

export type BackOfficePersona = "order_management" | "customer_support_partner";

export const BACK_OFFICE_HOME = "/back-office";
export const DEVICE_PROVISIONING_PATH = "/device-provisioning";

/** The design's Quick Demo Access entries for the two personas (`G0e`). */
export const BACK_OFFICE_PERSONAS: {
  key: BackOfficePersona;
  label: string;
  description: string;
}[] = [
  {
    key: "order_management",
    label: "Order Management",
    description: "Sample enterprise applications and device provisioning",
  },
  {
    key: "customer_support_partner",
    label: "Customer Support Partner",
    description: "Sample customer details and support tickets",
  },
];

/** The two back-office staff roles Settings → Team invites, and the persona each signs in to. */
export const BACK_OFFICE_STAFF_ROLES: {
  value: "ORDER_MANAGER" | "CUSTOMER_SUPPORT_PARTNER";
  persona: BackOfficePersona;
  label: string;
  description: string;
}[] = [
  {
    value: "ORDER_MANAGER",
    persona: "order_management",
    label: "Order management",
    description: "Reviews enterprise applications and manages customer accounts and support partner assignments.",
  },
  {
    value: "CUSTOMER_SUPPORT_PARTNER",
    persona: "customer_support_partner",
    label: "Customer Support Partner",
    description: "Looks after assigned enterprise customers and raises support tickets.",
  },
];

/** The persona a backend role always signs in to, or null for platform staff. */
export function personaOfRole(role: string | null | undefined): BackOfficePersona | null {
  return BACK_OFFICE_STAFF_ROLES.find(r => r.value === role)?.persona ?? null;
}

export function personaLabel(persona: BackOfficePersona): string {
  return persona === "customer_support_partner" ? "Customer Support Partner" : "Order Management";
}

export type BackOfficeAccess = {
  persona: BackOfficePersona | null;
  restricted: boolean;
  isCsp: boolean;
  isOrderManagement: boolean;
  canReviewApplications: boolean;
  canManageAccounts: boolean;
  canAssignPartners: boolean;
  canTerminate: boolean;
  canManagePlatform: boolean;
};

/** What the signed-in admin may do under the active persona (the design's `Lf`). */
export function backOfficeAccess(persona: BackOfficePersona | null): BackOfficeAccess {
  return {
    persona,
    restricted: persona !== null,
    isCsp: persona === "customer_support_partner",
    isOrderManagement: persona === "order_management",
    canReviewApplications: persona !== "customer_support_partner",
    canManageAccounts: persona !== "customer_support_partner",
    canAssignPartners: persona !== "customer_support_partner",
    canTerminate: persona === null,
    canManagePlatform: persona === null,
  };
}

/**
 * Whether a persona may open a path (the design's `Ygt`). Both personas get the
 * dashboard and Tenants (with tenant details); the Customer Support Partner gets
 * Tickets, Order Management gets Device Provisioning and application review.
 */
export function isBackOfficePathAllowed(persona: BackOfficePersona | null, pathname: string): boolean {
  if (!persona)
    return pathname !== BACK_OFFICE_HOME;
  if (pathname === BACK_OFFICE_HOME || pathname === "/tenants")
    return true;
  if (persona === "customer_support_partner")
    return pathname === "/support" || (/^\/tenants\/[^/]+$/.test(pathname) && !pathname.startsWith("/tenants/onboarding"));
  return pathname === DEVICE_PROVISIONING_PATH
    || /^\/tenants\/onboarding\/[^/]+$/.test(pathname)
    || /^\/tenants\/[^/]+$/.test(pathname);
}
