import companyLogo from "@/assets/company-logo.png";

/**
 * ponytail: mock data from fleetflow parity port — wire to packages/api.
 * The signed-in partner organisation shown in the sidebar, header and Settings.
 */
export const DEMO_PARTNER = {
  organizationName: "St Andrews LTD",
  logoUrl: companyLogo,
  contactName: "Andrew Stone",
  email: "andrew@standrews.ng",
  phone: "+234 803 700 4412",
  address: "8 Kofo Abayomi Street, Victoria Island, Lagos",
} as const;
