import {
  minutesBetween, nowIso,
} from "@truckmoov/app-core/utils/time-utils";
import { useEffect } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { useAuthStore } from "@/stores/authStore";

const LAST_ACTIVE_KEY = "portal-last-active";
const EVENTS = [
  "pointerdown",
  "keydown",
  "scroll",
  "touchstart",
  "mousemove",
] as const;
const CHECK_EVERY_MS = 30_000;

/** Signs the portal out after `minutes` without input, across every open tab of it. */
export function useIdleSignOut(minutes: number | undefined) {
  const logout = useAuthStore(s => s.logout);
  const navigate = useNavigate();

  useEffect(
    () => {
      if (!minutes)
        return;
      let last = 0;
      const touch = () => {
        const now = Date.now();
        if (now - last < 5_000)
          return;
        last = now;
        localStorage.setItem(
          LAST_ACTIVE_KEY,
          nowIso(),
        );
      };
      touch();
      EVENTS.forEach(e => window.addEventListener(
        e,
        touch,
        { passive: true },
      ));
      const timer = window.setInterval(
        async () => {
          const idle = minutesBetween(
            localStorage.getItem(LAST_ACTIVE_KEY),
            nowIso(),
          );
          if (idle === null || idle < minutes)
            return;
          window.clearInterval(timer);
          await logout();
          toast.info(`Signed out after ${minutes} minutes without activity.`);
          navigate("/auth");
        },
        CHECK_EVERY_MS,
      );
      return () => {
        EVENTS.forEach(e => window.removeEventListener(
          e,
          touch,
        ));
        window.clearInterval(timer);
      };
    },
    [
      minutes,
      logout,
      navigate,
    ],
  );
}
