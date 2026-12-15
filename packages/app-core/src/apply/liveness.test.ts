import { describe, expect, it, vi } from "vitest";
import { dojahOptions, LIVENESS_SCRIPTS, livenessPollInterval, qoreIdConfig } from "./liveness";

const applicant = { firstName: "Ada", middleName: "Ngozi", lastName: "Obi", email: "ada@example.com", phone: "+2348000000000" };
const callbacks = () => ({ onFinished: vi.fn(), onClosed: vi.fn(), onError: vi.fn() });

describe("liveness launch", () => {
  it("loads each provider's own script", () => {
    expect(LIVENESS_SCRIPTS.dojah).toContain("widget.dojah.io");
    expect(LIVENESS_SCRIPTS.qoreid).toContain("qoreid.com");
  });

  it("starts the Dojah widget on the server's reference and passes the NIN for the face match", () => {
    const handlers = callbacks();
    const options = dojahOptions(
      { provider: "dojah", appId: "app", publicKey: "pk", widgetId: "w1", referenceId: "ref-1234567890", idType: "nin", idNumber: "70123456789" },
      applicant,
      handlers,
    );
    expect(options).toMatchObject({ app_id: "app", p_key: "pk", reference_id: "ref-1234567890", config: { widget_id: "w1" }, gov_data: { nin: "70123456789" } });
    options.onSuccess();
    expect(handlers.onFinished).toHaveBeenCalledOnce();
  });

  it("sends no NIN to Dojah for another ID type", () => {
    const options = dojahOptions(
      { provider: "dojah", appId: "a", publicKey: "p", widgetId: "w", referenceId: "ref-1234567890", idType: "passport", idNumber: "A1234567" },
      applicant,
      callbacks(),
    );
    expect(options.gov_data).toBeUndefined();
  });

  it("starts QoreID with the session token, reference and applicant name", () => {
    const handlers = callbacks();
    const config = qoreIdConfig(
      { provider: "qoreid", token: "jwt", customerReference: "ref-1", productCode: "liveness_nin", expiresAt: null, idType: "nin", idNumber: "70123456789" },
      applicant,
      handlers,
    );
    expect(config).toMatchObject({
      token: "jwt",
      customerReference: "ref-1",
      applicantData: { firstname: "Ada", middlename: "Ngozi", lastname: "Obi" },
      identityData: { idType: "nin", idNumber: "70123456789" },
    });
    config.closedEventTrigger();
    expect(handlers.onClosed).toHaveBeenCalledOnce();
  });

  it("polls only while a pending result is awaited", () => {
    expect(livenessPollInterval("pending", true)).toBe(3000);
    expect(livenessPollInterval("pending", false)).toBe(false);
    expect(livenessPollInterval("passed", true)).toBe(false);
    expect(livenessPollInterval(undefined, true)).toBe(false);
  });
});
