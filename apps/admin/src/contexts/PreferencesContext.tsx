import type {
  SystemDateFormat, SystemDefaultTimeRange, SystemTimeFormat,
} from "@truckmoov/api/auth";
import type { DateInput } from "@truckmoov/app-core/utils/time-utils";
import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { getSystemSettingsQueryOptions } from "@truckmoov/api/auth";
import { formatPatternInTimezone } from "@truckmoov/app-core/utils/time-utils";
import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
} from "react";
import { useAuthStore } from "@/stores/authStore";

type PreferencesContextType = {
  /** IANA zone from Settings → Display Defaults; every admin timestamp renders in it. */
  timezone: string;
  dateFormat: SystemDateFormat;
  timeFormat: SystemTimeFormat;
  /** Settings → Display Defaults "Default Reporting Range". */
  defaultTimeRange: SystemDefaultTimeRange;
  formatDate: (value: DateInput) => string;
  formatDateTime: (value: DateInput) => string;
};

const DEFAULTS = {
  timezone: "Africa/Lagos",
  dateFormat: "dd/MM/yyyy" as SystemDateFormat,
  timeFormat: "24h" as SystemTimeFormat,
  defaultTimeRange: "last_7_days" as SystemDefaultTimeRange,
};

const TIME_PATTERN: Record<SystemTimeFormat, string> = {
  "12h": "h:mm a",
  "24h": "HH:mm",
};

const PreferencesContext = createContext<PreferencesContextType | undefined>(undefined);

/** The platform's Display Defaults (GET /auth/system/settings), applied across the admin app. */
export function PreferencesProvider({ children }: { children: ReactNode }) {
  const signedIn = useAuthStore(s => s.isAuthenticated);
  const settings = useQuery({
    ...getSystemSettingsQueryOptions(),
    enabled: signedIn,
  });
  const defaults = settings.data?.data?.defaults;
  const timezone = defaults?.timezone || DEFAULTS.timezone;
  const dateFormat = defaults?.dateFormat || DEFAULTS.dateFormat;
  const timeFormat = defaults?.timeFormat || DEFAULTS.timeFormat;
  const defaultTimeRange = defaults?.defaultTimeRange || DEFAULTS.defaultTimeRange;

  const formatDate = useCallback(
    (value: DateInput) => formatPatternInTimezone(
      value,
      dateFormat,
      timezone,
    ),
    [
      dateFormat,
      timezone,
    ],
  );
  const formatDateTime = useCallback(
    (value: DateInput) => formatPatternInTimezone(
      value,
      `${dateFormat}, ${TIME_PATTERN[timeFormat]}`,
      timezone,
    ),
    [
      dateFormat,
      timeFormat,
      timezone,
    ],
  );

  const value = useMemo(
    () => ({
      timezone,
      dateFormat,
      timeFormat,
      defaultTimeRange,
      formatDate,
      formatDateTime,
    }),
    [
      timezone,
      dateFormat,
      timeFormat,
      defaultTimeRange,
      formatDate,
      formatDateTime,
    ],
  );

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences() {
  const ctx = useContext(PreferencesContext);
  if (!ctx)
    throw new Error("usePreferences must be used within a PreferencesProvider");
  return ctx;
}
