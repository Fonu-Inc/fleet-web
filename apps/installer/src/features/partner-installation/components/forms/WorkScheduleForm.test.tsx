import { QueryClientProvider } from "@tanstack/react-query";
import {
  fireEvent, render, screen, waitFor,
} from "@testing-library/react";
import { axiosInstance } from "@truckmoov/api/lib/axios-instance";
import { queryClient } from "@truckmoov/api/lib/query-client";
import {
  describe, expect, it, vi,
} from "vitest";
import { WorkScheduleForm } from "./WorkScheduleForm";

function open(workingDays: string[]) {
  const sent: {
    method?: string; url?: string; data?: string;
  }[] = [];
  axiosInstance.defaults.baseURL = "http://api.test";
  axiosInstance.defaults.adapter = async (config) => {
    sent.push(config);
    return {
      data: { data: {} }, status: 200, statusText: "OK", headers: {}, config,
    };
  };
  const onDone = vi.fn();
  render(
    <QueryClientProvider client={queryClient}>
      <WorkScheduleForm
        installer={{
          id: "i1", workingDays, timeSlots: [
            "08:00 - 10:00",
            "not a slot",
          ],
        }}
        onDone={onDone}
      />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole(
    "button",
    { name: "Save Schedule" },
  ));
  return {
    sent, onDone,
  };
}

describe(
  "work schedule form",
  () => {
    it(
      "sends only days and slots, in the API's spelling",
      async () => {
        const {
          sent, onDone,
        } = open([
          "Wed",
          "Mon",
        ]);
        await waitFor(() => expect(onDone).toHaveBeenCalled());
        expect(sent[0].method).toBe("patch");
        expect(sent[0].url).toBe("/auth/installer/partner/installers/i1");
        expect(JSON.parse(sent[0].data ?? "")).toEqual({
          workingDays: [
            "mon",
            "wed",
          ], timeSlots: ["08:00-10:00"],
        });
      },
    );

    it(
      "asks for at least one working day",
      async () => {
        const { sent } = open([]);
        expect(await screen.findByText("Select at least one working day.")).toBeInTheDocument();
        expect(sent).toHaveLength(0);
      },
    );
  },
);
