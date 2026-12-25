import type { InstallerJobListItem } from "@truckmoov/api/auth";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  fireEvent, render, screen, waitFor,
} from "@testing-library/react";
import { axiosInstance } from "@truckmoov/api/lib/axios-instance";
import { queryClient } from "@truckmoov/api/lib/query-client";
import { MemoryRouter } from "react-router";
import {
  beforeEach, describe, expect, it, vi,
} from "vitest";
import { dayNote } from "@/features/jobs/utils/dayBookings";
import { OffersTableCard } from "./OffersTableCard";

const ZONE = "Africa/Lagos";
function job(over: Partial<InstallerJobListItem>) {
  return ({
    id: "j1",
    jobNumber: "FL-1",
    companyName: "Kola Cold Chain",
    siteContactName: "Kola",
    siteContactPhone: "0800",
    address: "1 Road",
    city: "Yaba",
    state: "Lagos",
    vehicleCount: 1,
    deviceCount: 1,
    scheduledDate: "2027-01-07",
    scheduledAt: "2027-01-07T14:00:00Z",
    createdAt: "2026-12-20T09:00:00Z",
    status: "scheduled",
    ...over,
  }) as InstallerJobListItem;
}
const offer = job({
  id: "offer", companyName: "Zenco Foods", siteContactPhone: null, status: "assigned", scheduledAt: "2027-01-07T08:00:00Z",
});

let booked: InstallerJobListItem[];
let answer: "ok" | "fail" | "never";
let lists: Record<string, unknown>[];
let rejected: { reason: string }[];

beforeEach(() => {
  // The radio group measures itself, which jsdom cannot do.
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  queryClient.clear();
  booked = [];
  answer = "ok";
  lists = [];
  rejected = [];
  axiosInstance.defaults.baseURL = "http://api.test";
  axiosInstance.defaults.adapter = async (config) => {
    const reply = (data: unknown) => ({
      status: 200, statusText: "", headers: {}, config, data: { data },
    });
    if (config.method !== "get") {
      rejected.push(JSON.parse(config.data));
      return reply({ id: "offer" });
    }
    lists.push(config.params);
    if (answer === "never")
      return new Promise(() => {});
    if (answer === "fail") {
      throw Object.assign(
        new Error("down"),
        {
          config, response: {
            status: 500, data: {},
          },
        },
      );
    }
    const start = (config.params.page - 1) * 100;
    return reply({
      items: booked.slice(
        start,
        start + 100,
      ),
      total: booked.length,
    });
  };
});

function show(offers = [offer]) {
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <OffersTableCard
          offers={offers}
          loading={false}
          zone={ZONE}
        />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe(
  "the free that day line",
  () => {
    it(
      "asks once for all offers, across their days, and says free when nothing is booked",
      async () => {
        show([
          job({
            ...offer, id: "later", scheduledAt: "2027-01-09T08:00:00Z",
          }),
          offer,
        ]);
        expect(await screen.findAllByText("You are free that day")).toHaveLength(2);
        expect(lists).toHaveLength(1);
        expect(lists[0]).toMatchObject({
          scheduledFrom: "2027-01-07", scheduledTo: "2027-01-09",
        });
        expect(lists[0].status).not.toContain("assigned");
      },
    );

    it(
      "shows a booked job",
      async () => {
        booked = [job({})];
        show();
        expect(await screen.findByText("You have a job that day")).toBeInTheDocument();
      },
    );

    it(
      "finds a job on a later page",
      async () => {
        booked = [
          ...Array.from(
            { length: 100 },
            (_, i) => job({
              id: `x${i}`, scheduledDate: "2027-01-06",
            }),
          ),
          job({}),
        ];
        show();
        expect(await screen.findByText("You have a job that day")).toBeInTheDocument();
        expect(lists).toHaveLength(2);
      },
    );

    it(
      "does not count an overdue offer nobody accepted",
      async () => {
        booked = [
          job({
            status: "overdue", siteContactPhone: null,
          }),
        ];
        show();
        expect(await screen.findByText("You are free that day")).toBeInTheDocument();
      },
    );

    it.each([
      "fail",
      "never",
    ] as const)(
      "says nothing when the check does not answer (%s)",
      async (how) => {
        answer = how;
        show();
        await waitFor(() => expect(lists).toHaveLength(1));
        await waitFor(() => expect(queryClient.isFetching()).toBe(how === "never" ? 1 : 0));
        expect(screen.queryByText(/that day/)).toBeNull();
      },
    );

    it(
      "names one job with its time, counts several, and goes by the Lagos day",
      () => {
        const at = offer.scheduledAt;
        expect(dayNote(
          [job({})],
          at,
          ZONE,
        )).toBe("You have a job that day: Kola Cold Chain, 3:00 PM");
        expect(dayNote(
          [
            job({}),
            job({ id: "j2" }),
          ],
          at,
          ZONE,
        )).toBe("You have 2 jobs that day");
        // 23:30 UTC on the 6th is already the 7th in Lagos.
        expect(dayNote(
          [job({})],
          "2027-01-06T23:30:00Z",
          "America/New_York",
        )).toContain("You have a job that day");
      },
    );
  },
);

describe(
  "rejecting an offer",
  () => {
    function open() {
      show();
      fireEvent.click(screen.getByRole(
        "button",
        { name: "Reject" },
      ));
      return screen.getByRole(
        "button",
        { name: "Reject offer" },
      );
    }

    it(
      "names the offer and stays off until a reason is picked, then sends the reason alone",
      async () => {
        const send = open();
        expect(screen.getByText("Zenco Foods, Thursday 7 January. The offer moves to another installer and will not come back.")).toBeInTheDocument();
        expect(send).toBeDisabled();
        fireEvent.change(
          screen.getByLabelText("Add a note (optional)"),
          { target: { value: "a note alone is not enough" } },
        );
        expect(send).toBeDisabled();
        fireEvent.change(
          screen.getByLabelText("Add a note (optional)"),
          { target: { value: "  " } },
        );
        fireEvent.click(screen.getByLabelText("Something else"));
        expect(send).toBeEnabled();
        fireEvent.click(send);
        await waitFor(() => expect(rejected).toEqual([{ reason: "Something else" }]));
      },
    );

    it(
      "joins the note to the reason and never passes 500 characters",
      async () => {
        const send = open();
        const note = screen.getByLabelText<HTMLTextAreaElement>("Add a note (optional)");
        fireEvent.click(screen.getByLabelText("I don't have the tools"));
        fireEvent.change(
          note,
          { target: { value: "x".repeat(note.maxLength) } },
        );
        fireEvent.click(send);
        await waitFor(() => expect(rejected).toHaveLength(1));
        expect(rejected[0].reason).toMatch(/^I don't have the tools\. x+$/);
        expect(rejected[0].reason).toHaveLength(500);
      },
    );

    it(
      "keeps the offer when asked to",
      async () => {
        open();
        fireEvent.click(screen.getByRole(
          "button",
          { name: "Keep offer" },
        ));
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
        expect(rejected).toEqual([]);
      },
    );
  },
);
