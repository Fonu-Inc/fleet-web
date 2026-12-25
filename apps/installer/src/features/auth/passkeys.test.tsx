import { QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup, fireEvent, render, screen, waitFor,
} from "@testing-library/react";
import { axiosInstance } from "@truckmoov/api/lib/axios-instance";
import { queryClient } from "@truckmoov/api/lib/query-client";
import {
  MemoryRouter, Route, Routes,
} from "react-router";
import {
  afterEach, beforeEach, expect, it, vi,
} from "vitest";
import AuthPage from "@/features/auth/components/pages/AuthPage";
import { SaferSignInOffer } from "@/features/auth/components/ui/SaferSignInOffer";
import { PasskeysCard } from "@/features/profile/components/ui/PasskeysCard";

// Newer Node versions hide jsdom's localStorage, and the session store reads it on import.
const stored = vi.hoisted(() => {
  const map = new Map<string, string>();
  Object.defineProperty(
    globalThis,
    "localStorage",
    {
      configurable: true,
      value: {
        getItem: (k: string) => map.get(k) ?? null,
        setItem: (k: string, v: string) => void map.set(
          k,
          v,
        ),
        removeItem: (k: string) => void map.delete(k),
      },
    },
  );
  return map;
});

type Answer = [status: number, body: unknown];
const SESSION = {
  accessToken: "a", refreshToken: "r", expiresIn: 900, user: {
    id: "u", email: "a@b.test", role: "INSTALLER", tenantId: "t",
  },
};
const CODES = [
  "aaaaa-11111",
  "bbbbb-22222",
];
const PASSKEY = {
  id: "p1", name: "Chrome on Mac", createdAt: "2026-12-12T09:00:00Z", lastUsedAt: null,
};
function cancelled() {
  return Promise.reject(new DOMException(
    "cancelled",
    "NotAllowedError",
  ));
}

let touch: boolean;
let answers: Record<string, Answer[]>;
let sent: [string, unknown][];
const get = vi.fn();
const create = vi.fn();

beforeEach(() => {
  touch = false;
  answers = {};
  sent = [];
  stored.clear();
  queryClient.clear();
  get.mockReset().mockResolvedValue({ toJSON: () => ({ id: "signed" }) });
  create.mockReset().mockResolvedValue({ toJSON: () => ({ id: "made" }) });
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
  vi.stubGlobal(
    "PublicKeyCredential",
    {
      parseRequestOptionsFromJSON: (o: unknown) => o, parseCreationOptionsFromJSON: (o: unknown) => o,
    },
  );
  document.elementFromPoint = () => null;
  Object.defineProperty(
    navigator,
    "credentials",
    {
      configurable: true, value: {
        get, create,
      },
    },
  );
  axiosInstance.defaults.adapter = async (config) => {
    const key = `${config.method} ${config.url!.replace(
      "/auth/installer",
      "",
    )}`;
    if (config.method !== "get") {
      sent.push([
        key,
        config.data && JSON.parse(config.data),
      ]);
    }
    const queue = answers[key];
    const [
      status,
      body,
    ] = (queue && queue.length > 1 ? queue.shift() : queue?.[0]) ?? [
      200,
      {},
    ];
    const response = {
      data: status < 400 ? { data: body } : body, status, statusText: "", headers: {}, config,
    };
    if (status >= 400) {
      throw Object.assign(
        new Error("x"),
        {
          config, response,
        },
      );
    }
    return response;
  };
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function button(name: string) {
  return screen.getByRole(
    "button",
    { name },
  );
}
const click = (name: string) => fireEvent.click(button(name));

function open(ui: React.ReactNode) {
  render(<QueryClientProvider client={queryClient}><MemoryRouter initialEntries={["/auth"]}>{ui}</MemoryRouter></QueryClientProvider>);
}

/** Types email and password; the server answers with these methods, or a session for none. */
async function signIn(methods: string[]) {
  answers["post /login"] = [
    [
      200,
      methods.length
        ? {
            twoFactorRequired: true, step: "code", challengeToken: "c", methods, ...(methods.includes("passkey") && { passkey: { challenge: "x" } }),
          }
        : SESSION,
    ],
  ];
  answers["get /get-started"] = [
    [
      200,
      { kyc: { status: "verified" } },
    ],
  ];
  open(
    <Routes>
      <Route
        path="/auth"
        element={<AuthPage />}
      />
      <Route
        path="/"
        element={(
          <>
            <p>Dashboard</p>
            <SaferSignInOffer />
          </>
        )}
      />
    </Routes>,
  );
  fireEvent.change(
    screen.getByLabelText(/Email/),
    { target: { value: "a@b.test" } },
  );
  fireEvent.change(
    screen.getByPlaceholderText("Password"),
    { target: { value: "secret" } },
  );
  click("Sign In");
  await waitFor(() => expect(sent.length).toBeGreaterThan(0));
}

it(
  "opens the passkey window straight away when a passkey is the only way",
  async () => {
    await signIn([
      "passkey",
      "recovery_code",
    ]);
    expect(await screen.findByText("Dashboard")).toBeTruthy();
    expect(get).toHaveBeenCalledOnce();
    expect(sent[1]).toEqual([
      "post /login/passkey",
      {
        challengeToken: "c", credential: { id: "signed" },
      },
    ]);
    expect(screen.queryByText("Make your sign-in safer")).toBeNull();
  },
);

it(
  "leaves the choices on screen when the passkey is cancelled",
  async () => {
    get.mockImplementation(cancelled);
    await signIn([
      "passkey",
      "recovery_code",
    ]);
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(button("Use my passkey")).toBeTruthy();
    expect(screen.queryByRole(
      "button",
      { name: "Use an authenticator code" },
    )).toBeNull();
    click("Use a recovery code");
    expect(await screen.findByLabelText("Recovery code")).toBeTruthy();
    // No authenticator on this account, so no way to switch to one.
    expect(screen.queryByText("Use authenticator code")).toBeNull();
  },
);

it(
  "asks which way when both are on, and can switch from the code to the passkey",
  async () => {
    await signIn([
      "passkey",
      "authenticator",
      "recovery_code",
    ]);
    expect(await screen.findByText("Confirm it's you")).toBeTruthy();
    expect(get).not.toHaveBeenCalled();
    click("Use an authenticator code");
    expect(await screen.findByLabelText("Authenticator code")).toBeTruthy();
    click("Use my passkey instead");
    expect(await screen.findByText("Dashboard")).toBeTruthy();
  },
);

it(
  "tries a refused passkey again, and goes back to the password once the sign-in has expired",
  async () => {
    answers["post /login/passkey"] = [
      [
        401,
        { message: "That passkey did not work. Try again or use another way." },
      ],
      [
        401,
        {
          code: "sign_in_expired", message: "This sign-in has expired; start again",
        },
      ],
    ];
    await signIn([
      "passkey",
      "recovery_code",
    ]);
    expect(await screen.findByText("That passkey did not work. Try again or use another way.")).toBeTruthy();
    click("Use my passkey");
    expect(await screen.findByText("Installer sign in")).toBeTruthy();
  },
);

it(
  "offers no passkey on a phone or in a browser without them",
  async () => {
    touch = true;
    await signIn([
      "passkey",
      "authenticator",
      "recovery_code",
    ]);
    expect(await screen.findByLabelText("Authenticator code")).toBeTruthy();
    expect(screen.queryByText("Use my passkey instead")).toBeNull();
    cleanup();
    touch = false;
    vi.stubGlobal(
      "PublicKeyCredential",
      undefined,
    );
    await signIn([
      "passkey",
      "recovery_code",
    ]);
    expect(await screen.findByLabelText("Recovery code")).toBeTruthy();
    expect(get).not.toHaveBeenCalled();
  },
);

it(
  "offers no recovery code once they are all used",
  async () => {
    await signIn([
      "passkey",
      "authenticator",
    ]);
    expect(await screen.findByText("Confirm it's you")).toBeTruthy();
    expect(screen.queryByText("Use a recovery code")).toBeNull();
    click("Use an authenticator code");
    expect(await screen.findByLabelText("Authenticator code")).toBeTruthy();
    expect(screen.queryByText("Use a recovery code")).toBeNull();
    cleanup();
    touch = true;
    await signIn(["passkey"]);
    expect(await screen.findByText(/on the computer that has your passkey/)).toBeTruthy();
    expect(screen.queryByText("Use my passkey")).toBeNull();
  },
);

it(
  "offers a safer sign-in after a password-only one, and stays quiet after Not now",
  async () => {
    await signIn([]);
    expect(await screen.findByText("Make your sign-in safer")).toBeTruthy();
    click("Not now");
    await waitFor(() => expect(screen.queryByText("Make your sign-in safer")).toBeNull());
    cleanup();
    await signIn([]);
    expect(await screen.findByText("Dashboard")).toBeTruthy();
    expect(screen.queryByText("Make your sign-in safer")).toBeNull();
  },
);

it(
  "adds the first passkey: the password when asked, then the recovery codes",
  async () => {
    answers["get /passkeys"] = [
      [
        200,
        [],
      ],
    ];
    answers["post /passkeys/start"] = [
      [
        422,
        {
          code: "password_required", message: "x",
        },
      ],
      [
        422,
        {
          code: "wrong_password", message: "That password is not right",
        },
      ],
      [
        200,
        { challenge: "x" },
      ],
    ];
    answers["post /passkeys"] = [
      [
        200,
        {
          ...PASSKEY, recoveryCodes: CODES,
        },
      ],
    ];
    open(<PasskeysCard hasAuthenticator={false} />);
    click("Add a passkey");
    fireEvent.change(
      await screen.findByPlaceholderText("Password"),
      { target: { value: "secret" } },
    );
    click("Continue");
    expect(await screen.findByText("That password is not right")).toBeTruthy();
    expect(create).not.toHaveBeenCalled();
    click("Continue");
    expect(await screen.findByText("aaaaa-11111")).toBeTruthy();
    expect(sent.map(s => s[1])).toEqual([
      {},
      { currentPassword: "secret" },
      { currentPassword: "secret" },
      { credential: { id: "made" } },
    ]);
  },
);

it(
  "removes a passkey only after asking, and says what is left",
  async () => {
    answers["get /passkeys"] = [
      [
        200,
        [PASSKEY],
      ],
    ];
    open(<PasskeysCard hasAuthenticator={false} />);
    fireEvent.click(await screen.findByRole(
      "button",
      { name: "Remove Chrome on Mac" },
    ));
    expect(await screen.findByText(/You'll only need your password to sign in/)).toBeTruthy();
    expect(sent).toEqual([]);
    click("Remove passkey");
    await waitFor(() => expect(sent.map(s => s[0])).toEqual(["delete /passkeys/p1"]));
  },
);
