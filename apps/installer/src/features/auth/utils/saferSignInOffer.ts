const KEY = "truckmoov_installer_safer_sign_in_hidden_at";
const HIDDEN_FOR_MS = 30 * 24 * 60 * 60 * 1000;

/** Router state that opens the offer on the page a password-only sign-in lands on. */
export type SaferSignInState = { offerSaferSignIn?: boolean } | null;

export function isSaferSignInOfferHidden() {
  return Date.now() - Number(localStorage.getItem(KEY)) < HIDDEN_FOR_MS;
}

/** "Not now": quiet on this computer for 30 days. */
export function hideSaferSignInOffer() {
  localStorage.setItem(
    KEY,
    String(Date.now()),
  );
}
