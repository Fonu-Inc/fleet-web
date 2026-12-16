import type { TenantLicence } from "@truckmoov/api/billing";
import {
  render, screen,
} from "@testing-library/react";
import {
  expect, it, vi,
} from "vitest";
import { CurrentPlanCard } from "./CurrentPlanCard";

const { licence } = vi.hoisted(() => ({ licence: { current: null as TenantLicence | null } }));

vi.mock(
  "@truckmoov/api/billing",
  () => ({
    useTenantLicence: () => ({
      isLoading: false, isError: false, data: { data: licence.current },
    }),
  }),
);
vi.mock(
  "@/features/billing/hooks/useSubscriptionLifecycle",
  () => ({ useAutoRenew: () => ({ data: { data: { autoRenew: true } } }) }),
);

function plan(paidAt: string | null): TenantLicence {
  const end = new Date(Date.now() + 200 * 86_400_000).toISOString().slice(
    0,
    10,
  );
  return {
    planCode: "m2m_standard",
    planName: "Standard",
    deviceCount: 1,
    periodStart: "2026-12-15",
    periodEnd: end,
    paidAt,
    daysLeft: 200,
    status: "active",
    renewalInvoiceId: null,
    pricePerDeviceNgn: null,
    renewalPricePerDeviceNgn: null,
    totalPaidNgn: null,
    validityDays: 365,
    invoiceNumber: null,
    devicesInUse: null,
    vehiclesInUse: null,
    simsInUse: null,
  };
}

it(
  "shows Active for a paid period",
  () => {
    licence.current = plan("2026-12-15T10:00:00.000Z");
    render(<CurrentPlanCard />);

    expect(screen.getByText("Active")).toBeTruthy();
    expect(screen.queryByText("No payment recorded")).toBeNull();
  },
);

it(
  "never shows Active without a paid date",
  () => {
    licence.current = plan(null);
    render(<CurrentPlanCard />);

    expect(screen.queryByText("Active")).toBeNull();
    expect(screen.getByText("No payment recorded")).toBeTruthy();
  },
);
