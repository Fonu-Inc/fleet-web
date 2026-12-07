import {
  daysAgoAt, toDateParam,
} from "@truckmoov/app-core/utils/time-utils";

/*
 * ponytail: mock data from fleetflow parity port — wire to packages/api.
 * The design app's St Andrews LTD sample set (its `dp-1` seed re-keyed for the new partner:
 * IMEIs 358… → 357…, jobs INS-1… → INS-3…, FMC130 blocked, an FMC920 draft). Dates are
 * relative to today so the screens always look recent.
 */

export type ModelStatus = "Draft" | "Waiting for Approval" | "Approved" | "Rejected" | "Blocked";

export type ModelCommand = {
  id: string;
  label: string;
  text: string;
  purpose: string;
};

export type ModelSequenceStep
  = | {
    id: string;
    kind: "command";
    commandId: string;
  }
  | {
    id: string;
    kind: "wait";
    seconds: number;
  }
  | {
    id: string;
    kind: "action";
    instruction: string;
  };

export type DeviceModel = {
  id: string;
  brand: string;
  manufacturer: string;
  model: string;
  deviceType: string;
  status: ModelStatus;
  features: string[];
  photos: string[];
  wiringNotes: string;
  installGuide: string;
  smsPassword: string;
  commands: ModelCommand[];
  sequence: ModelSequenceStep[];
  version: number;
  addedAt: string;
  rejectionReason?: string;
  /** Partner-defined command variables, e.g. `{report_interval}` = 30. */
  variables?: ModelVariable[];
  /** Edits to an approved model, waiting for platform approval as the next version. */
  pendingRevision?: ModelDraft & {
    version: number; smsPasswordSet?: boolean;
  };
  /** Whether an SMS password is saved; the server never sends it back. */
  smsPasswordSet?: boolean;
  /** Why the platform turned down the last proposed version. */
  revisionRejectionReason?: string;
};

export type ModelVariable = {
  name: string;
  value: string;
};

/** The fields of a model the partner fills in. */
export type ModelDraft = Pick<DeviceModel, "brand" | "manufacturer" | "model" | "deviceType" | "features" | "photos" | "wiringNotes" | "installGuide" | "smsPassword" | "commands" | "sequence"> & { variables: ModelVariable[] };

export type StockStatus = "Pending Approval" | "In Stock" | "Reserved" | "Assigned" | "Installed" | "Faulty" | "Retired";

export type StockDevice = {
  imei: string;
  modelId: string;
  status: StockStatus;
  jobId?: string;
  faultReason?: string;
  updatedAt: string;
  /** When it was uploaded (seed devices only have `updatedAt`). */
  addedAt?: string;
  /** Seed device. Stock by Model shows one sample device per model, like the design. */
  sample?: boolean;
};

export type InstallerStatus = "Active" | "Invited" | "Suspended" | "Removed";

export type Installer = {
  id: string;
  name: string;
  email: string;
  phone: string;
  states: string[];
  cities: string[];
  completedJobs: number;
  rating: number | null;
  status: InstallerStatus;
  addedAt: string;
  lga: string;
  serviceAreas: string[];
  capabilities: string[];
  workingDays: string[];
  timeSlots: string[];
  maxJobs: number;
  lastActivity?: string;
  kycCompleted?: boolean;
};

export type JobStatus = "Unassigned" | "Offered" | "Scheduled" | "In Progress" | "Problem" | "Done";

export type JobLog = {
  at: string;
  text: string;
};

export type Installation = {
  id: string;
  tenantType: "Enterprise" | "Owner-Operator";
  createdAt: string;
  customer: string;
  status: JobStatus;
  installerId?: string;
  address: string;
  state: string;
  city: string;
  siteContact: string;
  sitePhone: string;
  /** Scheduled day, `yyyy-MM-dd`. */
  date: string;
  slot: string;
  vehicles: string[];
  modelId: string;
  imeis: string[];
  progress: number;
  problem?: string;
  logs: JobLog[];
};

export type WaitlistEntry = {
  id: string;
  customer: string;
  email: string;
  modelId: string;
  quantity: number;
  allocated: number;
  joinedAt: string;
};

export type PartnerNotice = {
  id: string;
  at: string;
  text: string;
  href: string;
};

/** `yyyy-MM-dd`, `days` from today. */
const dayFromToday = (days: number) => toDateParam(daysAgoAt(-days));
function imei(n: number) {
  return `35${String(7e12 + n).padStart(
    13,
    "0",
  )}`;
}

function command(id: string, label: string, text: string, purpose: string): ModelCommand {
  return {
    id,
    label,
    text,
    purpose,
  };
}

function model(m: Pick<DeviceModel, "id" | "model" | "status" | "features" | "addedAt"> & Partial<DeviceModel>): DeviceModel {
  return {
    brand: "Teltonika",
    manufacturer: "Teltonika",
    deviceType: "Vehicle Tracker",
    photos: [],
    wiringNotes: "Red: +12V constant. Black: ground. Yellow: ignition (ACC).",
    installGuide: "Mount behind the dashboard with the GPS side facing up, away from metal panels.",
    smsPassword: "",
    commands: [
      command(
        "c1",
        "Set server",
        "setparam 2004:{server_address};2005:{server_port}",
        "Point the device to the FleetPro gateway",
      ),
      command(
        "c2",
        "Set APN",
        "setparam 2001:{apn}",
        "Configure mobile data",
      ),
      command(
        "c3",
        "Reboot",
        "cpureset",
        "Restart the device",
      ),
    ],
    sequence: [
      {
        id: "s1",
        kind: "command",
        commandId: "c2",
      },
      {
        id: "s2",
        kind: "wait",
        seconds: 30,
      },
      {
        id: "s3",
        kind: "command",
        commandId: "c1",
      },
      {
        id: "s4",
        kind: "action",
        instruction: "Switch the vehicle ignition on.",
      },
    ],
    version: 1,
    ...m,
  };
}

export function seedModels(): DeviceModel[] {
  return [
    model({
      id: "nd-m1",
      model: "FMB920",
      status: "Approved",
      features: ["SOS"],
      addedAt: daysAgoAt(200),
    }),
    model({
      id: "nd-m2",
      model: "FMC130",
      status: "Blocked",
      features: [
        "OBD",
        "Fuel Monitoring",
        "CAN Bus",
      ],
      addedAt: daysAgoAt(150),
    }),
    model({
      id: "nd-m3",
      model: "FMB003",
      deviceType: "OBD Tracker",
      status: "Waiting for Approval",
      features: ["OBD"],
      addedAt: daysAgoAt(3),
    }),
    model({
      id: "nd-m4",
      model: "FMB140",
      status: "Rejected",
      rejectionReason: "Installation guide is missing wiring for the immobiliser relay.",
      features: ["Immobiliser"],
      addedAt: daysAgoAt(12),
    }),
    model({
      id: "nd-m7",
      model: "FMC920",
      status: "Draft",
      features: ["SOS"],
      addedAt: daysAgoAt(1),
    }),
  ];
}

function firstBatchStatus(i: number): StockStatus {
  if (i < 6)
    return "In Stock";
  if (i < 9)
    return "Reserved";
  if (i < 11)
    return "Installed";
  if (i < 13)
    return "Assigned";
  return "Faulty";
}

export function seedStock(): StockDevice[] {
  return [
    ...Array.from(
      { length: 14 },
      (_, i): StockDevice => ({
        imei: imei(i),
        modelId: i < 9 ? "nd-m1" : "nd-m2",
        status: firstBatchStatus(i),
        jobId: i >= 6 && i < 13 ? (i < 9 ? "INS-3042" : "INS-3038") : undefined,
        faultReason: i === 13 ? "No GPS fix after three attempts" : undefined,
        updatedAt: daysAgoAt(14 - i),
      }),
    ),
    ...Array.from(
      { length: 36 },
      (_, i): StockDevice => ({
        imei: imei(500 + i),
        modelId: "nd-m1",
        status: "Reserved",
        jobId: "INS-3050",
        updatedAt: daysAgoAt(1),
      }),
    ),
    ...Array.from(
      { length: 4 },
      (_, i): StockDevice => ({
        imei: imei(100 + i),
        modelId: "nd-m3",
        status: "Pending Approval",
        updatedAt: daysAgoAt(3),
      }),
    ),
  ].map(d => ({
    ...d,
    sample: true,
  }));
}

function installer(i: Pick<Installer, "id" | "name" | "email" | "phone" | "status"> & Partial<Installer>): Installer {
  return {
    states: [],
    cities: [],
    completedJobs: 0,
    rating: null,
    addedAt: daysAgoAt(1),
    lga: "",
    serviceAreas: [],
    capabilities: [],
    workingDays: [
      "Mon",
      "Tue",
      "Wed",
      "Thu",
      "Fri",
    ],
    timeSlots: [
      "08:00 - 10:00",
      "10:00 - 12:00",
      "14:00 - 16:00",
    ],
    maxJobs: 3,
    ...i,
  };
}

export function seedInstallers(): Installer[] {
  return [
    installer({
      id: "nd-i1",
      name: "Tunde Akinwale",
      email: "tunde@standrews.ng",
      phone: "+234 803 220 1100",
      states: ["Lagos"],
      cities: [
        "Ikeja",
        "Lekki",
        "Victoria Island",
      ],
      completedJobs: 42,
      rating: 4.8,
      status: "Active",
      addedAt: daysAgoAt(240),
      lga: "Ikeja",
      serviceAreas: ["Ikeja"],
      capabilities: [
        "Tracker installation & wiring",
        "SIM installation & activation",
        "Device configuration & provisioning",
      ],
      lastActivity: daysAgoAt(0),
    }),
    installer({
      id: "nd-i2",
      name: "Bisi Ojo",
      email: "bisi@standrews.ng",
      phone: "+234 805 331 7720",
      states: [
        "Lagos",
        "Ogun",
      ],
      cities: [
        "Ikorodu",
        "Abeokuta",
        "Ota",
      ],
      completedJobs: 27,
      rating: 4.5,
      status: "Active",
      addedAt: daysAgoAt(190),
      lga: "Ikorodu",
      serviceAreas: ["Ikorodu"],
      capabilities: [
        "Tracker installation & wiring",
        "Fuel sensor installation & calibration",
        "Diagnostics, repairs & troubleshooting",
      ],
      lastActivity: daysAgoAt(0),
    }),
    installer({
      id: "nd-i3",
      name: "Emeka Nwosu",
      email: "emeka@standrews.ng",
      phone: "+234 807 448 9011",
      states: ["Oyo"],
      cities: ["Ibadan"],
      completedJobs: 11,
      rating: 4.1,
      status: "Suspended",
      addedAt: daysAgoAt(120),
      lga: "Ibadan North",
      serviceAreas: [
        "Ibadan North",
        "Ibadan South-West",
      ],
      capabilities: [
        "Tracker installation & wiring",
        "Device replacement & de-installation",
      ],
      lastActivity: daysAgoAt(34),
    }),
    installer({
      id: "nd-i4",
      name: "Aisha Bello",
      email: "aisha@standrews.ng",
      phone: "+234 809 117 2255",
      status: "Invited",
      workingDays: [],
      timeSlots: [],
      kycCompleted: false,
    }),
  ];
}

function job(j: Pick<Installation, "id" | "tenantType" | "createdAt" | "customer" | "status"> & Partial<Installation>): Installation {
  return {
    address: "Plot 7, Oregun Industrial Estate",
    state: "Lagos",
    city: "Ikeja",
    siteContact: "Yemi Balogun",
    sitePhone: "+234 802 555 0192",
    date: dayFromToday(2),
    slot: "10:00 - 12:00",
    vehicles: ["KJA-482AB"],
    modelId: "nd-m1",
    imeis: [],
    progress: 0,
    logs: [],
    ...j,
  };
}

export function seedInstallations(): Installation[] {
  return [
    job({
      id: "INS-3042",
      tenantType: "Enterprise",
      createdAt: daysAgoAt(6),
      customer: "Dangote Industries",
      status: "Scheduled",
      installerId: "nd-i1",
      vehicles: [
        "KJA-482AB",
        "LND-219XY",
        "APP-771KD",
      ],
      imeis: [
        imei(6),
        imei(7),
        imei(8),
      ],
      date: dayFromToday(0),
      logs: [
        {
          at: daysAgoAt(1),
          text: "Offered to Tunde Akinwale",
        },
        {
          at: daysAgoAt(
            1,
            12,
          ),
          text: "Accepted by Tunde Akinwale",
        },
      ],
    }),
    job({
      id: "INS-3038",
      tenantType: "Enterprise",
      createdAt: daysAgoAt(8),
      customer: "Lagos Express Logistics",
      status: "In Progress",
      installerId: "nd-i2",
      city: "Ikorodu",
      address: "33 Lagos Rd, Ikorodu",
      vehicles: [
        "EPE-102AA",
        "EPE-103AA",
        "EPE-104AA",
        "EPE-105AA",
      ],
      modelId: "nd-m2",
      imeis: [
        imei(9),
        imei(10),
        imei(11),
        imei(12),
      ],
      date: dayFromToday(0),
      progress: 50,
      logs: [
        {
          at: daysAgoAt(
            0,
            9,
          ),
          text: "Job started on arrival",
        },
        {
          at: daysAgoAt(
            0,
            10,
          ),
          text: "EPE-102AA: setparam 2004 sent · delivered",
        },
        {
          at: daysAgoAt(
            0,
            10,
          ),
          text: "EPE-102AA: first device report received · Confirmed",
        },
      ],
    }),
    job({
      id: "INS-3045",
      tenantType: "Owner-Operator",
      createdAt: daysAgoAt(2),
      customer: "Kano Agro Haulage",
      status: "Unassigned",
      state: "Oyo",
      city: "Ibadan",
      address: "Ring Rd, Ibadan",
      vehicles: [
        "IBD-332KL",
        "IBD-333KL",
      ],
      date: dayFromToday(4),
      slot: "14:00 - 16:00",
    }),
    job({
      id: "INS-3046",
      tenantType: "Owner-Operator",
      createdAt: daysAgoAt(1),
      customer: "Ayo Transport Services",
      status: "Offered",
      installerId: "nd-i1",
      city: "Lekki",
      address: "Admiralty Way, Lekki Phase 1",
      date: dayFromToday(3),
      slot: "08:00 - 10:00",
      logs: [
        {
          at: daysAgoAt(
            0,
            8,
          ),
          text: "Offered to Tunde Akinwale",
        },
      ],
    }),
    job({
      id: "INS-3031",
      tenantType: "Enterprise",
      createdAt: daysAgoAt(7),
      customer: "Ogun Cement Haulage",
      status: "Problem",
      installerId: "nd-i2",
      state: "Ogun",
      city: "Ota",
      address: "Idiroko Rd, Ota",
      vehicles: ["OTA-554MN"],
      date: dayFromToday(-1),
      progress: 70,
      problem: "Delivered, no report yet after two retries.",
      logs: [
        {
          at: daysAgoAt(
            1,
            11,
          ),
          text: "setparam 2004 sent · delivered",
        },
        {
          at: daysAgoAt(
            1,
            12,
          ),
          text: "No device report after 10 minutes",
        },
      ],
    }),
    job({
      id: "INS-3020",
      tenantType: "Enterprise",
      createdAt: daysAgoAt(16),
      customer: "Dangote Industries",
      status: "Done",
      installerId: "nd-i1",
      vehicles: [
        "KJA-110AB",
        "KJA-111AB",
      ],
      imeis: [
        imei(9),
        imei(10),
      ],
      date: dayFromToday(-9),
      progress: 100,
      logs: [
        {
          at: daysAgoAt(9),
          text: "Both devices confirmed and handed over",
        },
      ],
    }),
    job({
      id: "INS-3015",
      tenantType: "Enterprise",
      createdAt: daysAgoAt(22),
      customer: "Lagos Express Logistics",
      status: "Done",
      installerId: "nd-i2",
      date: dayFromToday(-15),
      progress: 100,
    }),
    job({
      id: "INS-3050",
      tenantType: "Enterprise",
      createdAt: daysAgoAt(3),
      customer: "Dangote Industries",
      status: "Scheduled",
      installerId: "nd-i1",
      address: "Dangote Depot, Apapa Wharf Rd",
      city: "Apapa",
      vehicles: Array.from(
        { length: 36 },
        (_, i) => `APP-${300 + i}DG`,
      ),
      imeis: Array.from(
        { length: 36 },
        (_, i) => imei(500 + i),
      ),
      date: dayFromToday(0),
      slot: "08:00 - 10:00",
      logs: [
        {
          at: daysAgoAt(2),
          text: "Accepted by Tunde Akinwale",
        },
      ],
    }),
    job({
      id: "INS-3051",
      tenantType: "Owner-Operator",
      createdAt: daysAgoAt(0),
      customer: "Ikeja City Couriers",
      status: "Unassigned",
      address: "18 Opebi Road",
      vehicles: ["KJA-621CP"],
      date: dayFromToday(2),
      slot: "08:00 - 10:00",
    }),
    job({
      id: "INS-3052",
      tenantType: "Enterprise",
      createdAt: daysAgoAt(1),
      customer: "Lekki Distribution Services",
      status: "Unassigned",
      city: "Lekki",
      address: "24 Admiralty Way",
      vehicles: [
        "LND-410DS",
        "LND-411DS",
      ],
      date: dayFromToday(3),
    }),
    job({
      id: "INS-3053",
      tenantType: "Enterprise",
      createdAt: daysAgoAt(2),
      customer: "Ikorodu Fleet Logistics",
      status: "Unassigned",
      city: "Ikorodu",
      address: "12 Lagos Road",
      vehicles: [
        "IKD-215FL",
        "IKD-216FL",
        "IKD-217FL",
      ],
      date: dayFromToday(4),
      slot: "14:00 - 16:00",
    }),
  ];
}

export function seedWaitlist(): WaitlistEntry[] {
  return [
    {
      id: "nd-w1",
      customer: "Kano Agro Haulage",
      email: "fleet@kanoagrohaulage.ng",
      modelId: "nd-m2",
      quantity: 10,
      allocated: 0,
      joinedAt: daysAgoAt(6),
    },
    {
      id: "nd-w2",
      customer: "Ayo Transport Services",
      email: "info@ayotransport.ng",
      modelId: "nd-m2",
      quantity: 4,
      allocated: 0,
      joinedAt: daysAgoAt(3),
    },
    {
      id: "nd-w3",
      customer: "Benue Fresh Foods",
      email: "logistics@benuefreshfoods.ng",
      modelId: "nd-m1",
      quantity: 12,
      allocated: 6,
      joinedAt: daysAgoAt(1),
    },
  ];
}

export function seedNotices(): PartnerNotice[] {
  return [
    {
      id: "nd-n1",
      at: daysAgoAt(
        0,
        9,
      ),
      text: "New installation job INS-3046 for Ayo Transport Services",
      href: "/installations?tab=installations",
    },
    {
      id: "nd-n2",
      at: daysAgoAt(
        0,
        8,
      ),
      text: "INS-3045 has no installer covering Ibadan",
      href: "/installations?tab=waitlist",
    },
    {
      id: "nd-n3",
      at: daysAgoAt(1),
      text: "FMB003 is waiting for platform approval",
      href: "/inventory?view=stock",
    },
    {
      id: "nd-n4",
      at: daysAgoAt(2),
      text: "FMB140 was rejected: installation guide is missing relay wiring",
      href: "/inventory?view=stock",
    },
    {
      id: "nd-n5",
      at: daysAgoAt(
        2,
        14,
      ),
      text: "Low stock: FMC130 has 0 units in stock",
      href: "/inventory?view=stock",
    },
    {
      id: "nd-n6",
      at: daysAgoAt(3),
      text: "Device 357000000000013 was reported faulty",
      href: "/inventory?view=stock",
    },
    {
      id: "nd-n7",
      at: daysAgoAt(
        1,
        15,
      ),
      text: "Benue Fresh Foods joined the FMB920 waitlist",
      href: "/installations?tab=waitlist",
    },
    {
      id: "nd-n8",
      at: daysAgoAt(
        1,
        12,
      ),
      text: "Installation problem on INS-3031: no device report",
      href: "/installations?tab=installations",
    },
  ];
}
