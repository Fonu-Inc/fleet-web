import { create } from "zustand";
import { persist } from "zustand/middleware";

type SidebarState = {
  collapsed: boolean;
  toggle: () => void;
  mobileOpen: boolean;
  openMobile: () => void;
  closeMobile: () => void;
};

/**
 * Sidebar collapse state, persisted so it survives a reload. The key is app-specific:
 * every dev server runs on `localhost`, which shares localStorage across ports.
 * Only `collapsed` is persisted; `mobileOpen` is transient.
 */
export const useSidebarStore = create<SidebarState>()(persist(
  set => ({
    collapsed: false,
    toggle: () => set(s => ({ collapsed: !s.collapsed })),
    mobileOpen: false,
    openMobile: () => set({ mobileOpen: true }),
    closeMobile: () => set({ mobileOpen: false }),
  }),
  {
    name: "device-partner-sidebar",
    partialize: s => ({ collapsed: s.collapsed }),
  },
));
