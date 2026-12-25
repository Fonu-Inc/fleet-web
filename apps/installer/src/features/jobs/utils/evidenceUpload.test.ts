import type { InstallerJobDetail } from "@truckmoov/api/auth";
import type { JobEvidence } from "./evidenceUpload";
import {
  expect, it,
} from "vitest";
import { deletePhotoMessage } from "./evidenceUpload";

const units = [
  {
    vehicleId: "v1", vehicle: { registrationNumber: "KJA-412XB" },
  },
  {
    vehicleId: "v2", vehicle: { registrationNumber: "LND-208AE" },
  },
] as InstallerJobDetail["units"];
function photo(id: string, vehicleId: string | null) {
  return ({
    id, vehicleId,
  }) as JobEvidence;
}
const a = photo(
  "a",
  "v1",
);
const b = photo(
  "b",
  "v1",
);
const c = photo(
  "c",
  "v1",
);
const only = photo(
  "d",
  "v2",
);
const old = photo(
  "e",
  null,
);

it.each([
  [
    "keeps two",
    [
      a,
      b,
      c,
    ],
    a,
    "It is taken off the job for good. KJA-412XB keeps its 2 other photos.",
  ],
  [
    "keeps one",
    [
      a,
      b,
    ],
    a,
    "It is taken off the job for good. KJA-412XB keeps its 1 other photo.",
  ],
  [
    "the only one",
    [
      a,
      only,
    ],
    only,
    "This is the only photo of LND-208AE. You need another one before you can complete the job.",
  ],
  [
    "the only one, but an earlier photo still covers the vehicle",
    [
      only,
      old,
    ],
    only,
    "It is taken off the job for good. This is the only photo of LND-208AE.",
  ],
  [
    "an earlier photo the vehicles need",
    [
      a,
      old,
    ],
    old,
    "It is taken off the job for good. Every vehicle needs a photo before you can complete the job.",
  ],
  [
    "an earlier photo nobody needs",
    [
      a,
      only,
      old,
    ],
    old,
    "It is taken off the job for good.",
  ],
])(
  "says what deleting costs: %s",
  (_, evidence, target, text) => {
    expect(deletePhotoMessage(
      {
        units, evidence,
      },
      target,
    )).toBe(text);
  },
);
