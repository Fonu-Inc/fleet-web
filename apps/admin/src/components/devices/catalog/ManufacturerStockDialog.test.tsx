import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import {
  previewManufacturerStock,
  uploadManufacturerStock,
} from "@truckmoov/api/auth/manufacturer-stock";
import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { ManufacturerStockDialog } from "./ManufacturerStockDialog";

vi.mock(
  "@truckmoov/api/auth/manufacturer-stock",
  () => ({
    previewManufacturerStock: vi.fn(),
    uploadManufacturerStock: vi.fn(),
  }),
);

const model = {
  manufacturer: "TrackerKing",
  model: "EC33B",
  mode: "restock" as const,
};

function chooseFile() {
  const file = new File(
    ["example CSV"],
    "stock.csv",
    { type: "text/csv" },
  );
  fireEvent.change(
    screen.getByLabelText("Select manufacturer stock CSV"),
    { target: { files: [file] } },
  );
  fireEvent.click(screen.getByRole(
    "button",
    { name: "Review CSV" },
  ));
  return file;
}

describe(
  "manufacturer stock upload",
  () => {
    beforeEach(() => vi.clearAllMocks());

    it(
      "reviews a single-unit restock, confirms the same file, and distinguishes held from available",
      async () => {
        vi.mocked(previewManufacturerStock).mockResolvedValue({
          groups: [
            {
              ...model, quantity: 1, newUnits: 1, skipped: 0, currentAvailable: 0, projectedAvailable: 1,
            },
          ],
          fingerprint: "reviewed",
          canUpload: true,
          issueCount: 0,
          issues: [],
        });
        vi.mocked(uploadManufacturerStock).mockResolvedValue({
          groups: [
            {
              ...model, added: 1, skipped: 0, held: 1, available: 0,
            },
          ],
        });
        const onImported = vi.fn();
        render(
          <ManufacturerStockDialog
            open
            onOpenChange={vi.fn()}
            onImported={onImported}
          />,
        );
        const file = chooseFile();
        expect(await screen.findByText(/TrackerKing EC33B · Restock/)).toBeInTheDocument();
        fireEvent.click(screen.getByRole(
          "button",
          { name: "Upload Devices" },
        ));
        expect(await screen.findByText(/1 added.*1 held for waitlist.*0 currently available/)).toBeInTheDocument();
        expect(uploadManufacturerStock).toHaveBeenCalledWith(
          file,
          "reviewed",
        );
        expect(onImported).toHaveBeenCalledOnce();
      },
    );

    it(
      "blocks invalid and all-skipped reviews from being submitted",
      async () => {
        vi.mocked(previewManufacturerStock).mockResolvedValue({
          groups: [],
          fingerprint: "invalid",
          canUpload: false,
          issueCount: 1,
          issues: [
            {
              line: 3, reason: "Duplicate IMEI",
            },
          ],
        });
        render(
          <ManufacturerStockDialog
            open
            onOpenChange={vi.fn()}
            onImported={vi.fn()}
          />,
        );
        chooseFile();
        expect(await screen.findByText("Line 3: Duplicate IMEI")).toBeInTheDocument();
        expect(screen.getByRole(
          "button",
          { name: "Upload Devices" },
        )).toBeDisabled();
        expect(uploadManufacturerStock).not.toHaveBeenCalled();

        fireEvent.click(screen.getByRole(
          "button",
          { name: "Back" },
        ));
        vi.mocked(previewManufacturerStock).mockResolvedValue({
          groups: [],
          fingerprint: "empty",
          canUpload: false,
          issueCount: 0,
          issues: [],
        });
        fireEvent.click(screen.getByRole(
          "button",
          { name: "Review CSV" },
        ));
        await waitFor(() => expect(screen.getByText("All units are already registered. There is nothing to add.")).toBeInTheDocument());
        expect(screen.getByRole(
          "button",
          { name: "Upload Devices" },
        )).toBeDisabled();
      },
    );
  },
);
