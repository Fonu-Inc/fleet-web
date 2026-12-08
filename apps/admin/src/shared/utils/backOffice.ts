/**
 * Back-office demo personas: Order Management and Customer Support Partner.
 *
 * As in the design app, a persona is a restricted view of a Platform Admin
 * session, picked from Quick Demo Access on the sign-in page. It is not a
 * backend role.
 *
 * ponytail: the backend has no Order Manager or Customer Support Partner role,
 * no support-partner directory and no tenant-to-partner assignment. The persona
 * lives in sessionStorage and the support-partner data in a browser-local store
 * (`shared/stores/supportPartnerStore.ts`). Replace both when the API has them.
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

/**
 * The two back-office roles Settings → Team adds to its role dropdown (the design's
 * `irs`). Inviting one adds the person to the browser-local staff list; no email
 * is sent.
 */
export const BACK_OFFICE_STAFF_ROLES: {
  value: BackOfficePersona;
  label: string;
  description: string;
}[] = [
  {
    value: "order_management",
    label: "Order management",
    description: "Reviews enterprise applications and manages customer accounts and support partner assignments.",
  },
  {
    value: "customer_support_partner",
    label: "Customer Support Partner",
    description: "Looks after assigned enterprise customers and raises support tickets.",
  },
];

export function isBackOfficeStaffRole(role: string): role is BackOfficePersona {
  return BACK_OFFICE_STAFF_ROLES.some(r => r.value === role);
}

/** The demo support partner the Customer Support Partner persona signs in as. */
export const CSP_DEMO_PARTNER_ID = "csp-demo-1";

/** Name and email shown in the header for each persona (the design's demo users). */
export const BACK_OFFICE_IDENTITY: Record<BackOfficePersona, {
  name: string; email: string;
}> = {
  customer_support_partner: {
    name: "Kemi Lawal",
    email: "kemi.lawal@fleetpro.ng",
  },
  order_management: {
    name: "Order Management",
    email: "orders@fleetpro.ng",
  },
};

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
