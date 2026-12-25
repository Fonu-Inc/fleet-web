import type { InstallerJobDetail } from "@truckmoov/api/auth";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  fireEvent, render, screen, waitFor, within,
} from "@testing-library/react";
import { axiosInstance } from "@truckmoov/api/lib/axios-instance";
import { queryClient } from "@truckmoov/api/lib/query-client";
import {
  afterEach, beforeEach, expect, it, vi,
} from "vitest";
import { EvidenceCard } from "./EvidenceCard";
import { InstallationReportCard } from "./InstallationReportCard";

vi.mock(
  "./InstallationUnitsTabs",
  () => ({ InstallationUnitsTabs: () => null }),
);

function unit(index: number, vehicleId: string, registrationNumber: string) {
  return {
    index,
    vehicleId,
    vehicle: {
      registrationNumber, make: "Mack", model: "Granite",
    },
    device: null,
    sim: null,
  };
}
function photo(id: string, vehicleId: string | null) {
  return {
    id, vehicleId, category: "device_installation", label: "Device", fileName: `${id}.jpg`, size: 1, createdAt: "2026-12-25T09:12:00Z",
  };
}
function job(evidence: ReturnType<typeof photo>[]) {
  return ({
    id: "j1",
    jobNumber: "INS-1",
    customer: {},
    units: [
      unit(
        0,
        "v1",
        "KJA-412XB",
      ),
      unit(
        1,
        "v1",
        "KJA-412XB",
      ),
      unit(
        2,
        "v2",
        "LND-208AE",
      ),
    ],
    checklist: { groups: [] },
    evidence,
    actions: { canUploadEvidence: true },
  }) as unknown as InstallerJobDetail;
}

const PHOTOS = [
  photo(
    "a",
    "v1",
  ),
  photo(
    "b",
    "v1",
  ),
  photo(
    "c",
    "v2",
  ),
];
let deleted: string[];

beforeEach(() => {
  deleted = [];
  axiosInstance.defaults.baseURL = "http://api.test";
  axiosInstance.defaults.adapter = async (config) => {
    if (config.method === "delete")
      deleted.push(config.url ?? "");
    return {
      status: 200,
      statusText: "",
      headers: {},
      config,
      data: {
        data: {
          url: `http://files.test${config.url}`, evidenceCategories: [],
        },
      },
    };
  };
});
afterEach(() => queryClient.clear());

const show = (ui: React.ReactNode) => render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
function report(evidence: ReturnType<typeof photo>[]) {
  return show(
    <InstallationReportCard
      job={job(evidence)}
      time="9:00 AM"
      zone="Africa/Lagos"
    />,
  );
}

it(
  "shows a finished job's photos once per vehicle, with no way to delete them",
  () => {
    report([
      ...PHOTOS,
      photo(
        "old",
        null,
      ),
    ]);
    expect(screen.getAllByText("Mack Granite · 2 photos")).toHaveLength(1);
    expect(screen.getByText("Mack Granite · 1 photo")).toBeTruthy();
    expect(screen.getByText("Earlier photos")).toBeTruthy();
    expect(screen.queryByRole(
      "button",
      { name: /Delete photo/ },
    )).toBeNull();
  },
);

it(
  "leaves the photos part out when the job has none",
  () => {
    report([]);
    expect(screen.queryByText("Installation photos")).toBeNull();
  },
);

it(
  "opens a photo larger and moves within that vehicle's photos only",
  async () => {
    report(PHOTOS);
    fireEvent.click(screen.getByRole(
      "button",
      { name: "Open photo 1 of 2, KJA-412XB" },
    ));
    const view = within(await screen.findByRole("dialog"));
    expect(view.getByText("Photo 1 of 2 · 25 Dec, 10:12 AM")).toBeTruthy();
    const previous = view.getByRole(
      "button",
      { name: "Previous" },
    ) as HTMLButtonElement;
    const next = view.getByRole(
      "button",
      { name: "Next" },
    ) as HTMLButtonElement;
    expect(previous.disabled).toBe(true);
    fireEvent.click(next);
    expect(view.getByText(/^Photo 2 of 2/)).toBeTruthy();
    expect(next.disabled).toBe(true);
    fireEvent.error(await view.findByRole("img"));
    expect(view.getByText("This photo could not be loaded.")).toBeTruthy();
  },
);

it(
  "deletes only after the installer confirms",
  async () => {
    show(
      <EvidenceCard
        job={job(PHOTOS)}
        zone="Africa/Lagos"
      />,
    );
    const bin = () => screen.getByRole(
      "button",
      { name: "Delete photo 1 of 1, LND-208AE" },
    );
    fireEvent.click(bin());
    expect(screen.getByText("This is the only photo of LND-208AE. You need another one before you can complete the job.")).toBeTruthy();
    fireEvent.click(screen.getByRole(
      "button",
      { name: "Keep it" },
    ));
    expect(deleted).toEqual([]);
    fireEvent.click(bin());
    fireEvent.click(screen.getByRole(
      "button",
      { name: "Delete photo" },
    ));
    await waitFor(() => expect(deleted).toEqual(["/auth/installer/jobs/j1/evidence/c"]));
  },
);
