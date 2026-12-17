import {
  describe, expect, it,
} from "vitest";
import {
  featureLabel, inputHint, inputLabel, needsDetails, stepSent, stepSetsText, typedInputs,
} from "@/features/jobs/utils/deviceGuide";

describe(
  "device guide",
  () => {
    it(
      "counts a step as sent once it was opened on the phone",
      () => {
        const sends = [
          {
            command: "Heartbeat", status: "opened_on_phone" as const,
          },
          {
            command: "Server settings", status: "opened_on_phone" as const,
          },
          {
            command: "Interval", status: "failed" as const,
          },
        ];
        expect(stepSent(
          { name: "Heartbeat" },
          sends,
        )).toBe(true);
        expect(stepSent(
          {
            name: "Set server", purpose: "server_setup",
          },
          sends,
        )).toBe(true);
        expect(stepSent(
          { name: "Interval" },
          sends,
        )).toBe(false);
      },
    );

    it(
      "asks for typed values or a missing SIM number before sending",
      () => {
        expect(inputLabel("server_port")).toBe("Server port");
        expect(needsDetails(
          { inputs: [] },
          "+2348031234567",
        )).toBe(false);
        expect(needsDetails(
          { inputs: ["apn"] },
          "+2348031234567",
        )).toBe(true);
        expect(needsDetails(
          {},
          null,
        )).toBe(true);
      },
    );

    it(
      "says in plain words what a step sets",
      () => {
        expect(stepSetsText([
          {
            key: "interval_moving", label: "Moving", unit: "seconds", value: 30,
          },
          {
            key: "interval_parked", label: "Parked", unit: "seconds", value: 300,
          },
        ])).toBe("Sets reporting to every 30 seconds while moving and every 300 seconds while parked");
        expect(stepSetsText([
          {
            key: "heartbeat_minutes", label: "Heartbeat", unit: "minutes", value: 3,
          },
        ])).toBe("Heartbeat every 3 minutes");
        expect(stepSetsText([])).toBe("");
      },
    );

    it(
      "hints at the format of typed values",
      () => {
        expect(inputHint("apn")).toBe("e.g. web.gprs.mtnnigeria.net");
        expect(inputHint("sos_number")).toBe("Phone number, e.g. 0803 123 4567");
        expect(inputHint("led_mode")).toBe("As written in the device manual for led mode");
      },
    );

    it(
      "never asks the installer for the server or a password",
      () => {
        expect(typedInputs([
          "server_address",
          "Server_Port",
          "port",
          "sms_password",
          "sos_number",
        ])).toEqual(["sos_number"]);
        expect(needsDetails(
          { inputs: ["password"] },
          "+2348031234567",
        )).toBe(false);
      },
    );

    it(
      "labels partner features",
      () => {
        expect(featureLabel("can_bus")).toBe("CAN Bus");
        expect(featureLabel("new_thing")).toBe("new thing");
      },
    );
  },
);
