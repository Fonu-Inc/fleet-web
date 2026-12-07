import type { DeviceModel } from "@/shared/utils/partnerDemoSeed";
import { csvCell } from "@/shared/utils/csv";

export const STOCK_CSV_COLUMNS = [
  "IMEI Number",
  "Device Model",
];

export type CheckedStockRow = {
  line: number;
  imei: string;
  model: string;
  errors: string[];
  modelId?: string;
};

/** Read `IMEI, model` rows from an uploaded CSV, skipping the header row. */
export function parseStockCsv(text: string): {
  imei: string;
  model: string;
}[] {
  const lines = text.replace(
    /^\uFEFF/,
    "",
  ).split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (lines[0]?.toLowerCase().includes("imei"))
    lines.shift();
  return lines.map((line) => {
    const [
      imei = "",
      model = "",
    ] = line.split(",").map(cell => cell.trim().replace(
      /^"|"$/g,
      "",
    ));
    return {
      imei,
      model,
    };
  });
}

/** The IMEI's last digit is a Luhn check digit; the server refuses IMEIs that fail it. */
export function imeiCheckDigitOk(imei: string): boolean {
  let sum = 0;
  for (let i = 0; i < imei.length; i++) {
    const d = Number(imei[imei.length - 1 - i]) * (i % 2 ? 2 : 1);
    sum += d > 9 ? d - 9 : d;
  }
  return sum % 10 === 0;
}

/** Check each row: a unique 15-digit IMEI that passes its check digit, and a registered, approved model. */
export function checkStockRows(rows: {
  imei: string;
  model: string;
}[], models: DeviceModel[], existingImeis: string[]): CheckedStockRow[] {
  const seen = new Set(existingImeis);
  return rows.map((row, i) => {
    const errors: string[] = [];
    const imei = row.imei.trim();
    const name = row.model.trim().toLowerCase();
    const model = models.find(m => `${m.manufacturer} ${m.model}`.toLowerCase() === name || m.model.toLowerCase() === name);
    if (!imei)
      errors.push("Missing IMEI");
    else if (!/^\d{15}$/.test(imei) || !imeiCheckDigitOk(imei))
      errors.push("Invalid IMEI");
    else if (seen.has(imei))
      errors.push("Duplicate IMEI");
    if (imei)
      seen.add(imei);
    if (!name)
      errors.push("Missing Device Model");
    else if (!model)
      errors.push("Unknown Model");
    else if (model.status !== "Approved")
      errors.push("Model Not Approved");
    return {
      line: i + 1,
      imei,
      model: row.model.trim(),
      errors,
      modelId: model?.id,
    };
  });
}

/** The template: headings plus up to two example rows for approved models. */
export function stockTemplate(approved: DeviceModel[]): string {
  const names = approved.length ? approved.map(m => `${m.manufacturer} ${m.model}`) : ["Teltonika FMB920"];
  return `${[
    STOCK_CSV_COLUMNS.join(","),
    ...names.slice(
      0,
      2,
    ).map((n, i) => `35800000000900${i + 1},${n}`),
  ].join("\n")}\n`;
}

/** The rejected rows with their errors, for the partner to fix and upload again. */
export function stockErrorReport(rows: CheckedStockRow[]): string {
  return `${[
    [
      ...STOCK_CSV_COLUMNS,
      "Errors",
    ].join(","),
    ...rows.filter(r => r.errors.length).map(r => [
      r.imei,
      r.model,
      r.errors.join("; "),
    ].map(csvCell).join(",")),
  ].join("\n")}\n`;
}
