import { QueryClientProvider } from "@tanstack/react-query";
import {
  fireEvent, render, screen, waitFor,
} from "@testing-library/react";
import { axiosInstance } from "@truckmoov/api/lib/axios-instance";
import { queryClient } from "@truckmoov/api/lib/query-client";
import {
  afterEach, beforeEach, describe, expect, it,
} from "vitest";
import { FaceCheck } from "./FaceCheck";

let status: string;
let calls: string[];

beforeEach(() => {
  status = "none";
  calls = [];
  axiosInstance.defaults.baseURL = "http://api.test";
  axiosInstance.defaults.adapter = async (config) => {
    if (config.method === "post") {
      calls.push("open");
      status = "passed";
    }
    return {
      data: {
        data: {
          status, launch: null, reason: null,
        },
      },
      status: 200,
      statusText: "OK",
      headers: {},
      config,
    };
  };
});

afterEach(() => queryClient.clear());

function show(saveId: () => Promise<void>) {
  render(
    <QueryClientProvider client={queryClient}>
      <FaceCheck
        person={{
          firstName: "Test", lastName: "Installer",
        }}
        saveId={saveId}
      />
    </QueryClientProvider>,
  );
}

async function start() {
  return fireEvent.click(await screen.findByRole(
    "button",
    { name: "Start Face Check" },
  ));
}

describe(
  "face check",
  () => {
    it(
      "saves the ID before opening the check, then shows the server's result",
      async () => {
        show(async () => {
          calls.push("save");
        });
        await start();
        expect(await screen.findByText("Verified")).toBeInTheDocument();
        expect(calls).toEqual([
          "save",
          "open",
        ]);
        expect(screen.queryByRole("button")).toBeNull();
      },
    );

    it(
      "does not open the check when the ID cannot be saved",
      async () => {
        show(() => Promise.reject(new Error("Enter the identification number.")));
        await start();
        expect(await screen.findByRole("alert")).toHaveTextContent("Enter the identification number.");
        expect(calls).toEqual([]);
      },
    );

    it(
      "asks for nothing more while an admin reviews the result",
      async () => {
        status = "review";
        show(async () => {});
        expect(await screen.findByText("Under review")).toBeInTheDocument();
        await waitFor(() => expect(screen.queryByRole("button")).toBeNull());
      },
    );
  },
);
