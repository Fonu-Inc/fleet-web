import {
  fireEvent, render, screen,
} from "@testing-library/react";
import {
  describe, expect, it, vi,
} from "vitest";
import { DeviceVerificationCell } from "./DeviceVerificationCell";

describe(
  "installer device verification controls",
  () => {
    it.each([
      "not_started",
      "failed",
      "verified",
    ] as const)(
      "has no manual verification control when %s",
      (status) => {
        render(
          <DeviceVerificationCell
            status={status}
            reason={null}
            controls
            beforeStart={false}
            busy={false}
            onCheck={vi.fn()}
          />,
        );

        expect(screen.queryByRole("button")).not.toBeInTheDocument();
      },
    );

    it(
      "lets an installer refresh the result while a device is reporting",
      () => {
        const onCheck = vi.fn();
        render(
          <DeviceVerificationCell
            status="waiting"
            reason={null}
            controls
            beforeStart={false}
            busy={false}
            onCheck={onCheck}
          />,
        );

        expect(screen.getByText("Waiting for the device to report")).toBeInTheDocument();
        fireEvent.click(screen.getByRole(
          "button",
          { name: "Check status" },
        ));
        expect(onCheck).toHaveBeenCalledTimes(1);
        expect(screen.queryByRole(
          "button",
          { name: "Verify device" },
        )).not.toBeInTheDocument();
      },
    );
  },
);
