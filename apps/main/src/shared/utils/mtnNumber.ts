/** MTN Nigeria prefixes, the server's list (telecom-master.use-cases normalizeMtnNumber). */
const MTN_PREFIX = /^(?:703|704|706|707|803|806|810|813|814|816|903|906|913|916)$/;

/** 0803…, 803…, 234803… or +234 803… to the 10-digit national number; null unless a Nigerian mobile number. */
export function nigerianMobile(input: string): string | null {
  const digits = input.replace(
    /[\s\-().]/g,
    "",
  ).replace(
    /^\+/,
    "",
  );
  if (!/^\d+$/.test(digits))
    return null;
  const national = digits.startsWith("234") && digits.length === 13
    ? digits.slice(3)
    : digits.startsWith("0") && digits.length === 11
      ? digits.slice(1)
      : digits.length === 10 ? digits : null;
  return national && /^[789]\d{9}$/.test(national) ? national : null;
}

/** 0803…, 803…, 234803… or +234 803… to 234XXXXXXXXXX; null unless an MTN Nigeria mobile number. */
export function normalizeMtnNumber(input: string): string | null {
  const national = nigerianMobile(input);
  return national && MTN_PREFIX.test(national.slice(
    0,
    3,
  ))
    ? `234${national}`
    : null;
}

export const MTN_NUMBER_ERROR = "Enter an MTN Nigeria mobile number, e.g. 0803 123 4567";

/** The mobile-money provider the API accepts for wallet top-ups. */
export const MOBILE_MONEY_PROVIDER = "mtn_momo";
