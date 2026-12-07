import { create } from "zustand";
import { persist } from "zustand/middleware";
import { DEFAULT_NOTIFICATION_PREFS } from "@/features/partner-settings/utils/notificationPrefs";

type SettingsState = {
  notifications: Record<string, boolean>;
  twoFactorEnabled: boolean;
  sessionTimeout: string;
  saveNotifications: (prefs: Record<string, boolean>) => void;
  setTwoFactor: (on: boolean) => void;
  setSessionTimeout: (minutes: string) => void;
};

/**
 * ponytail: mock data from fleetflow parity port — wire to packages/api.
 * Notification and security preferences, kept in the browser until the endpoints ship.
 */
export const useSettingsStore = create<SettingsState>()(persist(
  set => ({
    notifications: DEFAULT_NOTIFICATION_PREFS,
    twoFactorEnabled: false,
    sessionTimeout: "60",
    saveNotifications: notifications => set({ notifications }),
    setTwoFactor: twoFactorEnabled => set({ twoFactorEnabled }),
    setSessionTimeout: sessionTimeout => set({ sessionTimeout }),
  }),
  {
    name: "device-partner-settings",
    version: 1,
  },
));
