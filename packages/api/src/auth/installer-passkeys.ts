import { queryOptions, useMutation } from "@tanstack/react-query";
import { axiosInstance } from "../lib/axios-instance";
import { queryClient } from "../lib/query-client";
import type { ServerResponse } from "../lib/types";
import { AUTH_QUERY_KEY } from "./index";
import { useAuthStore } from "../lib/auth-store";
import type { AuthSession } from "./types";

/*
 * Installer passkeys: a second step after email and password, next to the authenticator code.
 * The browser calls live in the installer app (`features/auth/utils/passkey.ts`).
 */

export type InstallerPasskey = {
  id: string;
  /** The device it was made on, e.g. "Chrome on Mac". */
  name: string;
  createdAt: string;
  lastUsedAt: string | null;
};

const PASSKEYS = "/auth/installer/passkeys";
const PASSKEYS_KEY = ["installerPasskeys"];

export function installerPasskeysQueryOptions() {
  return queryOptions({
    queryKey: PASSKEYS_KEY,
    queryFn: async () => (await axiosInstance.get<ServerResponse<InstallerPasskey[]>>(PASSKEYS)).data.data,
  });
}

// The recovery codes are shared with the authenticator, so its count changes too.
function refresh() {
  queryClient.invalidateQueries({ queryKey: PASSKEYS_KEY });
  queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.twoFactor });
}

/** Without a password this works for 10 minutes after signing in, then 422 `password_required`. */
export function useStartInstallerPasskey() {
  return useMutation({
    mutationFn: async (data: { currentPassword?: string }) =>
      (await axiosInstance.post<ServerResponse<PublicKeyCredentialCreationOptionsJSON>>(`${PASSKEYS}/start`, data)).data.data,
  });
}

/** `recoveryCodes` is empty when the account already had some. */
export function useAddInstallerPasskey() {
  return useMutation({
    mutationFn: async (credential: unknown) =>
      (await axiosInstance.post<ServerResponse<InstallerPasskey & { recoveryCodes: string[] }>>(PASSKEYS, { credential })).data.data,
    onSuccess: refresh,
  });
}

export function useRemoveInstallerPasskey() {
  return useMutation({
    mutationFn: async (id: string) => {
      await axiosInstance.delete(`${PASSKEYS}/${id}`);
    },
    onSettled: refresh,
  });
}

/** 401 `sign_in_expired` means back to the password; any other 401 can be tried again with the same challenge. */
export function useInstallerLoginPasskey() {
  return useMutation({
    mutationFn: async (data: { challengeToken: string; credential: unknown }) =>
      (await axiosInstance.post<ServerResponse<AuthSession>>("/auth/installer/login/passkey", data)).data.data,
    onSuccess: session => useAuthStore.getState().setSession(session),
  });
}
