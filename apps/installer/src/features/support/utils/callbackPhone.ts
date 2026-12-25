/**
 * A Nigerian mobile number as "+234…", or null when it is not one. The same rule as the server's
 * validateNigerianPhone, so a number refused here would be refused there too.
 */
export function nigerianMobile(value: string) {
  const national = /^\+?(?:234|0)?([789][01]\d{8})$/.exec(value.trim().replace(
    /[\s()\-.]/g,
    "",
  ))?.[1];
  return national ? `+234${national}` : null;
}
