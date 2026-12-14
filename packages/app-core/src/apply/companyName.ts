// Mirrors the server's company-name-match.ts (indemnity signer vs organizationName); keep in step.

/** Lowercase, accents and punctuation dropped, single spaces. Word order and every word kept. */
export function normalizeCompanyName(name: string) {
  return name
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .split(/\s+/)
    .filter(Boolean)
    .join(" ");
}

/** Word for word: only case, accents, punctuation and spacing may differ. */
export function companyNameMatches(typed: string, companyName: string) {
  const a = normalizeCompanyName(typed);
  return a !== "" && a === normalizeCompanyName(companyName);
}

export function indemnityCompanyNameMessage(companyName: string) {
  return `Company name on the indemnity form must be "${companyName}", exactly as on your application`;
}

/** Mirrors the server's kyc person-name.ts: case, accents and punctuation dropped; words and their order kept. */
export function normalizePersonName(name: string) {
  return name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/['’`]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export function personNameMatches(typed: string, fullName: string) {
  const a = normalizePersonName(typed);
  return a !== "" && a === normalizePersonName(fullName);
}

/** Who signs the indemnity: an owner operator signs with their own full name, an enterprise with its company name. */
export type IndemnitySigner = {
  kind: "person" | "company";
  name: string;
};

export function indemnitySignerFor(applicantType: "enterprise" | "owner_operator", names: {
  organizationName: string;
  contactFullName: string;
}): IndemnitySigner {
  return applicantType === "owner_operator"
    ? {
        kind: "person",
        name: names.contactFullName,
      }
    : {
        kind: "company",
        name: names.organizationName,
      };
}

export function indemnityNameMatches(typed: string, signer: IndemnitySigner) {
  return signer.kind === "person" ? personNameMatches(typed, signer.name) : companyNameMatches(typed, signer.name);
}

export function indemnityNameMessage(signer: IndemnitySigner) {
  return signer.kind === "person"
    ? `Full name on the indemnity form must be "${signer.name}", exactly as on your application`
    : indemnityCompanyNameMessage(signer.name);
}
