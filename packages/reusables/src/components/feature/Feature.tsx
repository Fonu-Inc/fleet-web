import type { ReactNode } from "react";
import { useFeature } from "../../hooks/useFeatures";

/** Renders children only while the feature is on for the signed-in user. */
export function Feature({
  name, fallback = null, children,
}: {
  name: string;
  fallback?: ReactNode;
  children: ReactNode;
}) {
  return <>{useFeature(name) ? children : fallback}</>;
}
