import type { ReactNode } from "react";
import {
  Navigate, useLocation,
} from "react-router";
import {
  GET_STARTED_PATH, isOpenDuringSetup,
} from "@/shared/utils/setup";

/** Until verification is submitted, any URL but Get Started and support lands on Get Started. */
export function SetupGate({
  submitted, children,
}: {
  submitted: boolean | undefined;
  children: ReactNode;
}) {
  const { pathname } = useLocation();
  if (isOpenDuringSetup(pathname))
    return children;
  if (submitted === undefined)
    return null;
  if (!submitted) {
    return (
      <Navigate
        to={GET_STARTED_PATH}
        replace
      />
    );
  }
  return children;
}
