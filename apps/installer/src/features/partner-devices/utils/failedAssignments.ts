import type {
  DeviceModel, StockDevice,
} from "@/shared/utils/partnerDemoSeed";

/** A tenant who paid for this partner's devices, where the system could not pick the units. */
export type FailedAssignment = {
  id: string;
  customer: string;
  reference: string;
  manufacturer: string;
  model: string;
  paid: number;
  assigned: number;
  /** Design sample rows, labelled "Sample record" in the table. */
  sample: boolean;
};

export type FailedAssignmentRow = {
  failure: FailedAssignment;
  /** "Teltonika / FMB920". */
  model: string;
  remaining: number;
  /** The partner's In Stock units of this model, which could fill it. */
  units: StockDevice[];
  status: "Failed";
};

// ponytail: mock data from fleetflow parity port — wire to packages/api once failed automatic assignments are exposed to the partner
export const SAMPLE_FAILED_ASSIGNMENTS: FailedAssignment[] = [
  {
    id: "fa1",
    customer: "Sahel Freight Lines",
    reference: "APP-2026-0512",
    manufacturer: "Teltonika",
    model: "FMB920",
    paid: 4,
    assigned: 1,
    sample: true,
  },
  {
    id: "fa2",
    customer: "Delta Marine Supplies",
    reference: "DVR-2026-0231",
    manufacturer: "Teltonika",
    model: "FMC130",
    paid: 2,
    assigned: 0,
    sample: true,
  },
];

const sameModel = (m: DeviceModel, f: FailedAssignment) => m.manufacturer.toLowerCase() === f.manufacturer.toLowerCase() && m.model.toLowerCase() === f.model.toLowerCase();

/** Failures still owed units, each with the In Stock units that could fill it. */
export function failedAssignmentRows(
  failures: FailedAssignment[],
  models: DeviceModel[],
  stock: StockDevice[],
): FailedAssignmentRow[] {
  return failures.flatMap((failure) => {
    const remaining = Math.max(
      0,
      failure.paid - failure.assigned,
    );
    if (!remaining)
      return [];
    const modelIds = new Set(models.filter(m => sameModel(
      m,
      failure,
    )).map(m => m.id));
    return [
      {
        failure,
        model: `${failure.manufacturer} / ${failure.model}`,
        remaining,
        units: stock.filter(d => d.status === "In Stock" && modelIds.has(d.modelId)),
        status: "Failed" as const,
      },
    ];
  });
}
