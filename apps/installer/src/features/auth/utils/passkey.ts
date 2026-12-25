import { isTouchDevice } from "@truckmoov/reusables/components/auth/twoFactorUtils";

/**
 * Computers only: phones use the authenticator app.
 * shortcut: browsers without the JSON helpers (Safari before 18.4, Chrome before 129) get no
 * passkeys; convert the options by hand if installers there ask for them.
 */
export function canUsePasskeys() {
  return !isTouchDevice()
    && typeof PublicKeyCredential !== "undefined"
    && typeof PublicKeyCredential.parseRequestOptionsFromJSON === "function"
    && typeof PublicKeyCredential.parseCreationOptionsFromJSON === "function";
}

/** Opens the browser's window. Rejects with a DOMException when cancelled or when this computer has no passkey. */
export async function getPasskey(options: PublicKeyCredentialRequestOptionsJSON) {
  const credential = await navigator.credentials.get({ publicKey: PublicKeyCredential.parseRequestOptionsFromJSON(options) });
  return (credential as PublicKeyCredential).toJSON();
}

export async function createPasskey(options: PublicKeyCredentialCreationOptionsJSON) {
  const credential = await navigator.credentials.create({ publicKey: PublicKeyCredential.parseCreationOptionsFromJSON(options) });
  return (credential as PublicKeyCredential).toJSON();
}
