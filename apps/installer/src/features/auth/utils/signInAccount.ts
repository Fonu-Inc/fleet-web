import { useLocation } from "react-router";

/**
 * Installers and device partners share this app but are separate identities:
 * one email can be both, with a password each. Partners sign in under
 * /partner/auth, and their email links carry `account=partner`.
 */
export type SignInAccount = "installer" | "partner";

export function signInPath(account: SignInAccount, page = ""): string {
  return `${account === "partner" ? "/partner/auth" : "/auth"}${page}`;
}

export function useSignInAccount(): SignInAccount {
  const {
    pathname, search,
  } = useLocation();
  return pathname.startsWith("/partner/") || new URLSearchParams(search).get("account") === "partner" ? "partner" : "installer";
}
