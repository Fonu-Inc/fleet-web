import { QueryClientProvider } from "@tanstack/react-query";
import {
  fireEvent, render, screen, waitFor,
} from "@testing-library/react";
import { axiosInstance } from "@truckmoov/api/lib/axios-instance";
import { queryClient } from "@truckmoov/api/lib/query-client";
import { MemoryRouter } from "react-router";
import {
  beforeEach, describe, expect, it,
} from "vitest";
import { nigerianMobile } from "@/features/support/utils/callbackPhone";
import SupportPage from "./SupportPage";

let profilePhone: string | null;
let sent: {
  url?: string; method?: string; body: Record<string, unknown>;
}[];

beforeEach(() => {
  queryClient.clear();
  profilePhone = "+2348030000000";
  sent = [];
  axiosInstance.defaults.baseURL = "http://api.test";
  axiosInstance.defaults.adapter = async (config) => {
    const url = config.url ?? "";
    let data: unknown = {
      items: [], tickets: [], counts: {}, total: 0,
    };
    if (config.method !== "get") {
      sent.push({
        url, method: config.method, body: JSON.parse(config.data),
      });
      data = { id: "t1" };
    }
    else if (url.endsWith("/profile")) {
      data = { personal: { phoneNumber: profilePhone } };
    }
    else if (url.endsWith("/options")) {
      data = {
        supportCategories: [], fieldTips: [],
      };
    }
    return {
      status: 200, statusText: "", headers: {}, config, data: { data },
    };
  };
});

/** Opens the Device & Hardware form with everything but the callback number filled in. */
async function openForm() {
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <SupportPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByText("Device & Hardware"));
  // Title, the job search, then the details.
  fireEvent.change(
    screen.getAllByRole("textbox")[0],
    { target: { value: "No power" } },
  );
  fireEvent.change(
    screen.getAllByRole("textbox")[2],
    { target: { value: "No lights after wiring" } },
  );
  return screen.getByLabelText<HTMLInputElement>("Your callback number");
}

function type(field: HTMLElement, value: string) {
  return fireEvent.change(
    field,
    { target: { value } },
  );
}
function send() {
  return fireEvent.click(screen.getByRole(
    "button",
    { name: "Submit to installation desk" },
  ));
}

describe(
  "the callback number on a support ticket",
  () => {
    it(
      "starts with the profile's number and sends it",
      async () => {
        const field = await openForm();
        await waitFor(() => expect(field).toHaveValue("+2348030000000"));
        expect(screen.getByText("Only for this ticket. Your profile keeps its own number.")).toBeInTheDocument();
        send();
        await waitFor(() => expect(sent).toHaveLength(1));
        expect(sent[0].body.callbackPhone).toBe("+2348030000000");
      },
    );

    it(
      "sends a changed number with the ticket and leaves the profile alone",
      async () => {
        type(
          await openForm(),
          "0803 000 1234",
        );
        send();
        await waitFor(() => expect(sent).toHaveLength(1));
        expect(sent[0].body.callbackPhone).toBe("+2348030001234");
        expect(sent[0].url).toContain("/support/tickets");
      },
    );

    it.each([
      "0803 000",
      "",
    ])(
      "stops a wrong or empty number (%j) until it is corrected",
      async (wrong) => {
        const field = await openForm();
        await waitFor(() => expect(field).toHaveValue("+2348030000000"));
        type(
          field,
          wrong,
        );
        expect(screen.queryByText("Enter a valid Nigerian mobile number.")).toBeNull();
        send();
        expect(screen.getByText("Enter a valid Nigerian mobile number.")).toBeInTheDocument();
        expect(field).toBeInvalid();
        type(
          field,
          "08030001234",
        );
        expect(screen.queryByText("Enter a valid Nigerian mobile number.")).toBeNull();
        expect(sent).toEqual([]);
      },
    );

    it(
      "lets someone without a profile number type one",
      async () => {
        profilePhone = null;
        const field = await openForm();
        expect(field).toHaveValue("");
        type(
          field,
          "+2347010001234",
        );
        send();
        await waitFor(() => expect(sent[0]?.body.callbackPhone).toBe("+2347010001234"));
      },
    );

    it(
      "follows the server's rule for a Nigerian mobile",
      () => {
        for (const ok of [
          "08030001234",
          "+2348030001234",
          "2348030001234",
          "8030001234",
          " (0803) 000-1234 ",
        ]) {
          expect(nigerianMobile(ok)).toBe("+2348030001234");
        }
        for (const bad of [
          "",
          "0803000123",
          "080300012345",
          "06030001234",
          "08230001234",
          "0803000123a",
          "+4478030001234",
        ]) {
          expect(nigerianMobile(bad)).toBeNull();
        }
      },
    );
  },
);
