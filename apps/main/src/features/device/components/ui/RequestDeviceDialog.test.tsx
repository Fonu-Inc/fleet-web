import {
  QueryClient, QueryClientProvider,
} from "@tanstack/react-query";
import {
  fireEvent, render, screen, waitFor,
} from "@testing-library/react";
import { reviewDeviceSetupStock } from "@truckmoov/api/fleet";
import {
  beforeEach, expect, it, vi,
} from "vitest";
import { RequestDeviceDialog } from "./RequestDeviceDialog";

vi.mock(
  "@truckmoov/api/fleet",
  () => ({ reviewDeviceSetupStock: vi.fn() }),
);
vi.mock(
  "@/features/auth/hooks/useOrganizationType",
  () => ({ useIsOwnerOperatorAccount: () => false }),
);
vi.mock(
  "@truckmoov/api/auth",
  () => ({
    getPickupLocationsQueryOptions: () => ({
      queryKey: ["pickup-points"],
      queryFn: async () => ({
        data: [
          {
            id: "store-1", name: "Ikeja Store", state: "Lagos", area: "Ikeja",
          },
        ],
      }),
    }),
  }),
);
vi.mock(
  "@truckmoov/reusables/components/devices-stock-model-selects",
  () => ({
    DeviceStockModelSelects: ({ onChange }: { onChange: (model: unknown) => void }) => (
      <button
        type="button"
        onClick={() => onChange({
          id: "original", manufacturer: "TrackerKing", model: "EC33B",
        })}
      >
        Use TrackerKing EC33B
      </button>
    ),
  }),
);

const alternate = {
  modelId: "other", manufacturer: "TrackerKing", model: "EC40",
};
const reviewedLine = {
  requestId: "device-request", modelId: "original", manufacturer: "TrackerKing", model: "EC33B",
  requested: 3, originalNow: 1, waiting: 2, alternativeKind: "models" as const,
  options: [
    {
      ...alternate, available: 1,
    },
  ], replacements: [],
};

function openDialog(onSubmit = vi.fn(async () => ({ id: "request" }))) {
  const queryClient = new QueryClient();
  render(
    <QueryClientProvider client={queryClient}>
      <RequestDeviceDialog
        open
        onOpenChange={vi.fn()}
        onSubmit={onSubmit}
      />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole(
    "button",
    { name: "Use TrackerKing EC33B" },
  ));
  fireEvent.change(
    screen.getByLabelText(/Number of Devices Requested/),
    { target: { value: "3" } },
  );
  fireEvent.change(
    screen.getByLabelText(/Use Case/),
    { target: { value: "Track our vans" } },
  );
  fireEvent.click(screen.getByRole(
    "button",
    { name: "Check Availability" },
  ));
  return onSubmit;
}

beforeEach(() => vi.resetAllMocks());

it(
  "uses the shared alternatives picker and submits the reviewed selection only with waitlist consent",
  async () => {
    vi.mocked(reviewDeviceSetupStock)
      .mockResolvedValueOnce({
        fingerprint: "first", lines: [reviewedLine],
      })
      .mockResolvedValueOnce({
        fingerprint: "chosen", lines: [
          {
            ...reviewedLine, waiting: 1, replacements: [
              {
                ...alternate, quantity: 1,
              },
            ],
          },
        ],
      });
    const onSubmit = openDialog();
    fireEvent.click(await screen.findByRole(
      "button",
      { name: "View other models" },
    ));
    expect(screen.getByRole(
      "heading",
      { name: "Other models from TrackerKing" },
    )).toBeInTheDocument();
    fireEvent.change(
      screen.getByRole("spinbutton"),
      { target: { value: "1" } },
    );
    fireEvent.click(screen.getByRole(
      "button",
      { name: "Review selected devices" },
    ));
    const next = await screen.findByRole(
      "button",
      { name: "Continue to Pickup" },
    );
    expect(next).toBeDisabled();
    fireEvent.click(screen.getByRole(
      "checkbox",
      { name: /Join the waitlist for the remaining 1 device/ },
    ));
    fireEvent.click(next);
    fireEvent.click(await screen.findByRole(
      "radio",
      { name: /Ikeja Store/ },
    ));
    fireEvent.click(screen.getByRole(
      "button",
      { name: "Submit Request" },
    ));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      quantity: 3, pickupLocationId: "store-1", stockModelId: "original", stockFingerprint: "chosen",
      stockSelections: [
        {
          requestId: "device-request", modelId: "other", quantity: 1,
        },
      ], waitForRemainder: true,
    })));
  },
);

it(
  "does not let a customer proceed when inventory cannot be checked",
  async () => {
    vi.mocked(reviewDeviceSetupStock).mockRejectedValueOnce(new Error("Inventory offline"));
    const onSubmit = openDialog();
    expect(await screen.findByRole("alert")).toHaveTextContent("Inventory offline");
    expect(screen.queryByRole(
      "button",
      { name: "Continue to Pickup" },
    )).not.toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  },
);
