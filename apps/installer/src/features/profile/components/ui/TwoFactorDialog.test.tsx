import { QueryClientProvider } from "@tanstack/react-query";
import {
  fireEvent, render, screen,
} from "@testing-library/react";
import { axiosInstance } from "@truckmoov/api/lib/axios-instance";
import { queryClient } from "@truckmoov/api/lib/query-client";
import { TwoFactorDialog } from "@truckmoov/reusables/components/auth/TwoFactorDialog";
import {
  afterEach, beforeEach, expect, it, vi,
} from "vitest";

const LINK = "otpauth://totp/FleetPro:ada?secret=ABC234";
const CODES = [
  "aaaaa-11111",
  "bbbbb-22222",
];
let sent: string[];
let touch: boolean;
let newCodes: string[];
const copied = vi.fn(async () => {});
const onClose = vi.fn();

beforeEach(() => {
  sent = [];
  touch = false;
  newCodes = CODES;
  queryClient.clear();
  onClose.mockReset();
  copied.mockClear();
  vi.stubGlobal(
    "matchMedia",
    () => ({
      matches: touch, addEventListener() {}, removeEventListener() {},
    }),
  );
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  document.elementFromPoint = () => null;
  Object.defineProperty(
    navigator,
    "clipboard",
    {
      configurable: true, value: { writeText: copied },
    },
  );
  axiosInstance.defaults.adapter = async (config) => {
    if (config.method !== "get")
      sent.push(`${config.method} ${config.url} ${config.data ?? ""}`.trim());
    const data = config.method === "get"
      ? {
          enrolled: false, requiredByPlatform: false, recoveryCodesRemaining: 8,
        }
      : config.url!.endsWith("/enrol") ? {
        secret: "ABC234", otpauthUri: LINK,
      } : { recoveryCodes: newCodes };
    return {
      data: { data }, status: 200, statusText: "", headers: {}, config,
    };
  };
});
afterEach(() => vi.unstubAllGlobals());

function open(mode: "enable" | "disable") {
  return render(
    <QueryClientProvider client={queryClient}>
      <TwoFactorDialog
        mode={mode}
        onClose={onClose}
      />
    </QueryClientProvider>,
  );
}
function button(name: string) {
  return screen.getByRole<HTMLButtonElement>(
    "button",
    { name },
  );
}
function typeCode(label: string, code: string) {
  return fireEvent.change(
    screen.getByLabelText(label),
    { target: { value: code } },
  );
}

it(
  "turns on with the scanned code, then holds the recovery codes until they are saved",
  async () => {
    open("enable");
    expect(await screen.findByRole(
      "img",
      { name: "Two-factor setup QR code" },
    )).toBeTruthy();
    fireEvent.click(button("Copy the setup key"));
    expect(copied).toHaveBeenCalledWith("ABC234");
    expect(button("Turn on").disabled).toBe(true);
    typeCode(
      "Enter the 6-digit code it shows",
      "482913",
    );
    fireEvent.click(button("Turn on"));
    expect(await screen.findByText("Save your recovery codes")).toBeTruthy();
    expect(sent).toHaveLength(2);
    expect(sent[1]).toContain("{\"code\":\"482913\"}");

    expect(button("Done").disabled).toBe(true);
    // A stray click beside the window must not lose the codes.
    await new Promise(resolve => setTimeout(
      resolve,
      10,
    ));
    fireEvent.pointerDown(document.body);
    fireEvent.click(document.body);
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(button("Copy all"));
    await vi.waitFor(() => expect(button("Done").disabled).toBe(false));
    expect(copied).toHaveBeenLastCalledWith(CODES.join("\n"));
    fireEvent.click(button("Done"));
    expect(onClose).toHaveBeenCalledOnce();
  },
);

it(
  "opens the authenticator app on a phone instead of showing a code to scan",
  async () => {
    touch = true;
    open("enable");
    expect((await screen.findByRole(
      "link",
      { name: "Open your authenticator app" },
    )).getAttribute("href")).toBe(LINK);
    expect(screen.queryByRole("img")).toBeNull();
  },
);

it(
  "asks for a code to turn off, and starts no new setup",
  async () => {
    open("disable");
    expect(await screen.findByText(/You have 8 recovery codes left/)).toBeTruthy();
    typeCode(
      "Enter the 6-digit code from your authenticator app",
      "482913",
    );
    fireEvent.click(button("Turn off"));
    await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(sent).toHaveLength(1);
    expect(sent[0]).toContain("482913");
  },
);

it(
  "closes without a codes step when the account already has recovery codes",
  async () => {
    newCodes = [];
    open("enable");
    await screen.findByRole(
      "img",
      { name: "Two-factor setup QR code" },
    );
    typeCode(
      "Enter the 6-digit code it shows",
      "482913",
    );
    fireEvent.click(button("Turn on"));
    await vi.waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(screen.queryByText("Save your recovery codes")).toBeNull();
  },
);
