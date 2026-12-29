import type { InstallationHistoryEntry } from "@truckmoov/api/auth";
import type { Installation } from "@/shared/utils/partnerDemoSeed";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  fireEvent, render, screen, waitFor,
} from "@testing-library/react";
import { axiosInstance } from "@truckmoov/api/lib/axios-instance";
import { queryClient } from "@truckmoov/api/lib/query-client";
import {
  beforeEach, describe, expect, it, vi,
} from "vitest";
import { InstallationDetailsDialog } from "./InstallationDetailsDialog";

const toastError = vi.fn();
vi.mock(
  "sonner",
  () => ({
    toast: {
      error: (m: string) => toastError(m), success: vi.fn(),
    },
  }),
);
vi.mock(
  "@/shared/stores/partnerStore",
  () => ({
    usePartnerStore: <T,>(select: (s: unknown) => T) => select({
      models: [],
      installers: [
        {
          id: "i9", name: "Ngozi", status: "Active", kycCompleted: true, states: ["Lagos"], cities: [], capabilities: [], phone: "", email: "",
        },
      ],
    }),
  }),
);

function job(over: Partial<Installation> = {}): Installation {
  return {
    id: "o1", jobNumber: "JOB-12", tenantType: "Owner-Operator", createdAt: "2026-12-20T10:00:00Z", customer: "Ada Fleet",
    status: "Unassigned", address: "Ikeja, Lagos", state: "Lagos", city: "Ikeja", siteContact: "", sitePhone: "",
    date: "2026-12-30", slot: "08:00-12:00", vehicles: [], vehicleCount: 1, deviceCount: 1, modelId: "",
    attentionReason: null, canPickInstaller: false, ...over,
  };
}
function step(over: Partial<InstallationHistoryEntry>): InstallationHistoryEntry {
  return {
    id: over.step ?? "x", step: "booked", at: "2026-12-29T12:58:00Z", installer: null, actor: null, actorType: "system", reason: null, attentionReason: null, skipped: [], ...over,
  };
}

let detail: Record<string, unknown>;
let refuseAssign: boolean;
let gets: number;

beforeEach(() => {
  Element.prototype.scrollIntoView = () => {};
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.releasePointerCapture = () => {};
  queryClient.clear();
  toastError.mockReset();
  refuseAssign = false;
  gets = 0;
  detail = {
    units: [], evidence: [], checklist: {
      groups: [], completed: 0, total: 0,
    }, customer: { address: "" }, installer: null, history: [], canPickInstaller: false, problem: null,
  };
  axiosInstance.defaults.adapter = async (config) => {
    const reply = {
      statusText: "", headers: {}, config,
    };
    if (config.method === "post") {
      if (refuseAssign) {
        return Promise.reject(Object.assign(
          new Error("refused"),
          {
            config,
            response: {
              ...reply, status: 409, data: {
                statusCode: 409, code: "HAND_PICK_NOT_ALLOWED", message: "Not allowed",
              },
            },
          },
        ));
      }
      return {
        ...reply, status: 200, data: {
          data: {
            id: "o1", jobNumber: "JOB-12", status: "assigned", installer: {
              id: "i9", code: "I9", fullName: "Ngozi",
            },
          },
        },
      };
    }
    gets++;
    return {
      ...reply, status: 200, data: { data: detail },
    };
  };
});

function open(j: Installation) {
  render(
    <QueryClientProvider client={queryClient}>
      <InstallationDetailsDialog
        job={j}
        onOpenChange={vi.fn()}
      />
    </QueryClientProvider>,
  );
}

describe(
  "installation details",
  () => {
    it(
      "says nothing is recorded on a job with no history",
      async () => {
        open(job());
        expect(await screen.findByText("Nothing has been recorded on this installation yet.")).toBeTruthy();
      },
    );

    it(
      "lists what happened newest first, with reasons and who was busy",
      async () => {
        detail.history = [
          step({
            step: "no_one_left", attentionReason: "no_free_installer", skipped: [
              {
                installerId: "a", name: "Chidi", why: "busy",
              },
              {
                installerId: "b", name: "Bola", why: "busy",
              },
            ],
          }),
          step({
            step: "declined", installer: {
              id: "t", name: "Tunde",
            }, reason: "Too far",
          }),
          step({ step: "booked" }),
        ];
        open(job());
        const items = await screen.findAllByRole("listitem");
        expect(items.map(i => i.textContent)).toEqual([
          expect.stringContaining("No one left to ask"),
          expect.stringContaining("Tunde said no\"Too far\""),
          expect.stringContaining("Customer booked the installation"),
        ]);
        expect(screen.getByText(/Chidi and Bola are busy then/)).toBeTruthy();
      },
    );

    it(
      "offers no way to choose or change an installer unless the system ran out of people",
      async () => {
        open(job({
          status: "Scheduled", installerId: "i1", installerName: "Tunde",
        }));
        await screen.findByText("Nothing has been recorded on this installation yet.");
        expect(screen.queryByRole(
          "button",
          { name: /Choose an installer|Change|Assign/ },
        )).toBeNull();
      },
    );

    it(
      "shows the backend's reason when the job needs attention",
      async () => {
        open(job({
          attentionReason: "no_free_installer", canPickInstaller: true,
        }));
        expect(await screen.findByText(/Every installer in the area was busy, fully booked or said no\./)).toBeTruthy();
        expect(screen.getByText("Requires Attention")).toBeTruthy();
      },
    );

    it(
      "says plainly when the system found someone before the partner chose",
      async () => {
        detail.canPickInstaller = true;
        refuseAssign = true;
        open(job({
          attentionReason: "no_free_installer", canPickInstaller: true,
        }));
        fireEvent.click(await screen.findByRole(
          "button",
          { name: "Choose an installer" },
        ));
        fireEvent.click(screen.getByRole("combobox"));
        fireEvent.click(await screen.findByRole(
          "option",
          { name: /Ngozi/ },
        ));
        const before = gets;
        fireEvent.click(screen.getByRole(
          "button",
          { name: "Save" },
        ));
        await waitFor(() => expect(toastError).toHaveBeenCalledWith("The system has found an installer for this job in the meantime, so you can't choose one now."));
        await waitFor(() => expect(gets).toBeGreaterThan(before));
      },
    );

    it(
      "shows the installer's own words for a reported problem",
      async () => {
        detail.problem = {
          ticketId: "t1", displayId: "TCK-4", subject: "Wiring", description: "No ignition wire under the dash", reportedAt: "2026-12-29T13:00:00Z",
        };
        open(job({
          status: "Issue Reported", installerId: "i1", installerName: "Tunde", problem: "Issue TCK-4",
        }));
        expect(await screen.findByText("\"No ignition wire under the dash\"")).toBeTruthy();
      },
    );
  },
);
