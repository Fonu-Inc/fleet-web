export const GET_STARTED_PATH = "/get-started";

export const SETUP_PENDING_HINT = "Available once your verification is submitted.";

/** Get Started and support stay open until verification is submitted; every other page waits. */
export function isOpenDuringSetup(pathname: string): boolean {
  return [
    GET_STARTED_PATH,
    "/support",
  ].some(path => pathname === path || pathname.startsWith(`${path}/`));
}
