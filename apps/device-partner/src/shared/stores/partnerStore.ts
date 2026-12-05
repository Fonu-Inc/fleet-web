import type {
  DeviceModel,
  Installation,
  Installer,
  InstallerStatus,
  ModelDraft,
  PartnerNotice,
  StockDevice,
  WaitlistEntry,
} from "@/shared/utils/partnerDemoSeed";
import { nowIso } from "@truckmoov/app-core/utils/time-utils";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  allocateWaitlist, modelDeleteBlocker, newStockStatus,
} from "@/shared/utils/inventory";
import {
  seedInstallations,
  seedInstallers,
  seedModels,
  seedNotices,
  seedStock,
  seedWaitlist,
} from "@/shared/utils/partnerDemoSeed";

/** A partner's edits to an assigned device (Edit Details / Suspend / Reactivate). */
export type DeviceEdit = {
  imei?: string;
  manufacturer?: string;
  model?: string;
  firmwareVersion?: string;
  protocol?: string;
  status?: "active" | "inactive" | "suspended";
};

export type InstallerResult = { ok: true } | {
  ok: false;
  error: string;
};

const DUPLICATE_INSTALLER = "An installer with this email already exists.";

export type NewStockRow = {
  imei: string;
  modelId: string;
};

type PartnerState = {
  models: DeviceModel[];
  stock: StockDevice[];
  installers: Installer[];
  installations: Installation[];
  waitlist: WaitlistEntry[];
  notices: PartnerNotice[];
  /** Edits keyed by the device's original IMEI. */
  deviceEdits: Record<string, DeviceEdit>;
  editDevice: (imei: string, edit: DeviceEdit) => void;
  /**
   * Create a model, or update one. An approved model keeps its version and stores the edit as
   * `pendingRevision`; anything else becomes a Draft, or Waiting for Approval when `submit`.
   */
  saveModel: (draft: ModelDraft, options: {
    id?: string;
    submit: boolean;
  }) => void;
  /** Add uploaded devices. Returns how many were added and how many went to waiting customers. */
  addStock: (rows: NewStockRow[]) => {
    added: number;
    allocated: number;
  };
  deleteModel: (id: string) => { ok: true } | {
    ok: false;
    error: string;
  };
  markFaulty: (imei: string, reason: string) => void;
  /** Add an invited installer. Fails when the email is already in the list. */
  inviteInstaller: (invite: Pick<Installer, "name" | "email" | "phone">) => InstallerResult;
  updateInstaller: (id: string, patch: Partial<Installer>) => InstallerResult;
  setInstallerStatus: (id: string, status: InstallerStatus) => void;
  /** Put the sample data back as it was. */
  reset: () => void;
};

function seed() {
  return {
    models: seedModels(),
    stock: seedStock(),
    installers: seedInstallers(),
    installations: seedInstallations(),
    waitlist: seedWaitlist(),
    notices: seedNotices(),
    deviceEdits: {} as Record<string, DeviceEdit>,
  };
}

function newId(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(
    2,
    8,
  )}`;
}
function allocatedTotal(waitlist: WaitlistEntry[]) {
  return waitlist.reduce(
    (sum, w) => sum + w.allocated,
    0,
  );
}

/**
 * ponytail: mock data from fleetflow parity port — wire to packages/api.
 * The partner's models, stock, installers, installations, waitlist and notices, kept in the
 * browser like the design app's demo store. Replace each slice with a query hook as the
 * endpoints ship.
 */
export const usePartnerStore = create<PartnerState>()(persist(
  (set, get) => ({
    ...seed(),
    inviteInstaller: (invite) => {
      if (get().installers.some(i => i.email.toLowerCase() === invite.email.toLowerCase())) {
        return {
          ok: false,
          error: DUPLICATE_INSTALLER,
        };
      }
      set(s => ({
        installers: [
          {
            ...invite,
            id: newId("ins"),
            status: "Invited",
            completedJobs: 0,
            rating: null,
            addedAt: nowIso(),
            states: [],
            cities: [],
            lga: "",
            serviceAreas: [],
            capabilities: [],
            workingDays: [],
            timeSlots: [],
            maxJobs: 1,
            kycCompleted: false,
          },
          ...s.installers,
        ],
      }));
      return { ok: true };
    },
    updateInstaller: (id, patch) => {
      if (patch.email && get().installers.some(i => i.id !== id && i.email.toLowerCase() === patch.email!.toLowerCase())) {
        return {
          ok: false,
          error: DUPLICATE_INSTALLER,
        };
      }
      set(s => ({
        installers: s.installers.map(i => (i.id === id ? {
          ...i,
          ...patch,
        } : i)),
      }));
      return { ok: true };
    },
    setInstallerStatus: (id, status) => set(s => ({
      installers: s.installers.map(i => (i.id === id ? {
        ...i,
        status,
      } : i)),
    })),
    saveModel: (draft, {
      id, submit,
    }) => set((s) => {
      const existing = s.models.find(m => m.id === id);
      if (existing?.status === "Approved") {
        return {
          models: s.models.map(m => (m.id === id
            ? {
                ...m,
                pendingRevision: {
                  ...draft,
                  version: m.version + 1,
                },
              }
            : m)),
        };
      }
      const status = submit ? "Waiting for Approval" : "Draft";
      if (existing) {
        return {
          models: s.models.map(m => (m.id === id
            ? {
                ...m,
                ...draft,
                status,
                rejectionReason: undefined,
              }
            : m)),
        };
      }
      return {
        models: [
          {
            ...draft,
            id: newId("m"),
            status,
            version: 1,
            addedAt: nowIso(),
          },
          ...s.models,
        ],
      };
    }),
    addStock: (rows) => {
      const at = nowIso();
      const { models } = get();
      const devices: StockDevice[] = rows.map(r => ({
        imei: r.imei,
        modelId: r.modelId,
        sim: "",
        status: newStockStatus(models.find(m => m.id === r.modelId)),
        updatedAt: at,
        addedAt: at,
      }));
      const before = allocatedTotal(get().waitlist);
      set((s) => {
        let waitlist = s.waitlist;
        const usable = devices.filter(d => d.status === "In Stock");
        for (const modelId of new Set(usable.map(d => d.modelId))) {
          waitlist = allocateWaitlist(
            waitlist,
            modelId,
            usable.filter(d => d.modelId === modelId).length,
          );
        }
        return {
          stock: [
            ...devices,
            ...s.stock,
          ],
          waitlist,
        };
      });
      return {
        added: devices.length,
        allocated: allocatedTotal(get().waitlist) - before,
      };
    },
    deleteModel: (id) => {
      const s = get();
      const blocker = modelDeleteBlocker(
        id,
        s.stock,
        s.waitlist,
        s.installations,
      );
      if (blocker) {
        return {
          ok: false,
          error: blocker,
        };
      }
      set({
        models: s.models.filter(m => m.id !== id),
        stock: s.stock.filter(d => d.modelId !== id),
        waitlist: s.waitlist.filter(w => w.modelId !== id),
      });
      return { ok: true };
    },
    markFaulty: (imei, reason) => set(s => ({
      stock: s.stock.map(d => (d.imei === imei
        ? {
            ...d,
            status: "Faulty",
            faultReason: reason,
            updatedAt: nowIso(),
          }
        : d)),
    })),
    editDevice: (imei, edit) => set(s => ({
      deviceEdits: {
        ...s.deviceEdits,
        [imei]: {
          ...s.deviceEdits[imei],
          ...edit,
        },
      },
    })),
    reset: () => set(seed()),
  }),
  {
    name: "device-partner-demo-data",
    version: 1,
  },
));
