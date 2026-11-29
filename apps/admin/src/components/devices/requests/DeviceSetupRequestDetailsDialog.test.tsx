import type { SystemDeviceSetupRequest } from "@truckmoov/api/auth";
import {
  render,
  screen,
} from "@testing-library/react";
import {
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { DeviceSetupRequestDetailsDialog } from "./DeviceSetupRequestDetailsDialog";

const request: SystemDeviceSetupRequest = {
  id: "request-1",
  tenantId: "tenant-1",
  organisationName: "Test fleet",
  requestingEmail: null,
  manufacturer: "TrackerKing",
  model: "EC33B",
  trackerType: "hardwired",
  quantity: 1,
  simRequired: false,
  vehicleId: null,
  state: null,
  city: null,
  preferredInstallDate: null,
  useCase: null,
  notes: null,
  status: "installation_in_progress",
  kycStatus: "verified",
  assignedTo: "575fbd7f-4a8e-49db-839f-e5c65f9e0c13",
  decidedBy: "631e7f2d-6ed5-4054-9171-52b8fed5c5a7",
  decidedAt: null,
  decisionReason: null,
  timeline: [],
  createdAt: "2026-11-29T00:55:00.000Z",
  updatedAt: "2026-11-29T00:55:00.000Z",
};

function renderDetails(overrides: Partial<SystemDeviceSetupRequest> = {}) {
  render(
    <DeviceSetupRequestDetailsDialog
      request={{
        ...request, ...overrides,
      }}
      isLoading={false}
      isError={false}
      isBusy={false}
      onRetry={vi.fn()}
      onClose={vi.fn()}
      onApprove={vi.fn()}
      onReject={vi.fn()}
    />,
  );
}

describe(
  "device setup request names",
  () => {
    it(
      "renders the staff and installer names instead of their IDs",
      () => {
        renderDetails({
          decidedByName: "Platform Reviewer",
          assignedToName: "Field Installer",
        });
        expect(screen.getByText("Platform Reviewer")).toBeInTheDocument();
        expect(screen.getByText("Field Installer")).toBeInTheDocument();
        expect(screen.queryByText(request.decidedBy!)).not.toBeInTheDocument();
        expect(screen.queryByText(request.assignedTo!)).not.toBeInTheDocument();
      },
    );

    it(
      "never falls back to IDs when the names are unavailable",
      () => {
        renderDetails();
        expect(screen.getAllByText("Name unavailable")).toHaveLength(2);
        expect(screen.queryByText(request.decidedBy!)).not.toBeInTheDocument();
        expect(screen.queryByText(request.assignedTo!)).not.toBeInTheDocument();
      },
    );
  },
);
