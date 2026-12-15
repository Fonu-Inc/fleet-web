import type {
  OnboardingApplication,
  OnboardingApplicationVehicle,
  OnboardingDeviceRequestShortfall,
  OnboardingVehicleCheck,
  OnboardingVehicleDocumentType,
  OnboardingVehiclePapers,
} from "@truckmoov/api/auth";
import type { ServerErrorResponse } from "@truckmoov/api/lib/types";
import type {
  VehiclePaperErrors,
  VehiclePaperFiles,
} from "@truckmoov/app-core/apply/vehiclePapers";
import type { ReactNode } from "react";
import type { DetailState } from "@/features/apply/components/ui/DetailDialog";
import type { VehicleCheckRun } from "@/features/apply/components/ui/VehicleCheckDialog";
import type { VehicleValues } from "@/features/apply/utils/applySchemas";
import { useQuery } from "@tanstack/react-query";

import {
  getPickupLocationsQueryOptions,
  useAddOnboardingDeviceRequest,
  useAddOnboardingVehicle,
  useDeleteOnboardingDeviceRequest,
  useDeleteOnboardingVehicle,
  useSetOnboardingFulfilment,
  useUpdateOnboardingDeviceRequest,
  useUpdateOnboardingVehicle,
  useUploadOnboardingApplicationDocument,
} from "@truckmoov/api/auth";
import {
  getApplicationStockHolds, supportedStockModels,
} from "@truckmoov/api/auth/device-stock";
import {
  fulfilmentComplete,
  fulfilmentToPayload,
  OWNER_OPERATOR_VEHICLE_LIMIT,
  OWNER_OPERATOR_VEHICLE_LIMIT_MESSAGE,
  PURCHASE_TYPE_LABELS,
  requestedDeviceTotal,
  VEHICLE_TYPE_LABELS,
  vehicleSummary,
} from "@truckmoov/app-core/apply/applyTypes";
import {
  leadingCheck,
  paperLabel,
  paperStatus,
  VEHICLE_PAPERS,
  vehiclePapersState,
} from "@truckmoov/app-core/apply/vehiclePapers";
import {
  ArrowLeft,
  Car,
  ChevronDown,
  Eye,
  HardDrive,
  Pencil,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";

import {
  useCallback,
  useEffect,
  useState,
} from "react";
import { toast } from "sonner";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import {
  KEEP_VEHICLE_MODAL_OPEN,
  RequestDevicesModal,
  VehicleModal,
} from "@/features/apply/components/forms/ApplyModals";
import { VehicleBulkUploadModal } from "@/features/apply/components/forms/VehicleBulkUploadModal";
import { ApplicationSaveButton } from "@/features/apply/components/ui/ApplicationSaveButton";
import { DetailDialog } from "@/features/apply/components/ui/DetailDialog";
import { DeviceFulfilmentCard } from "@/features/apply/components/ui/DeviceFulfilmentCard";
import { VehicleCheckDialog } from "@/features/apply/components/ui/VehicleCheckDialog";
import { useConfirmDialog } from "@/features/apply/hooks/useConfirmDialog";
import { useApplyDraftStore } from "@/features/apply/stores/applyDraftStore";
import {
  vehicleToPayload,
  vehicleToValues,
} from "@/features/apply/utils/applySchemas";
import { cn } from "@/lib/utils";

/** The typed detail each mismatch reason or field points the applicant to. */
const MISMATCH_FIELD: Record<string, keyof VehicleValues> = {
  make: "make",
  model: "model",
  chassis_number: "chassisNumber",
  engine_number: "engineNumber",
};

const CHECKED_FIELDS: Array<keyof VehicleValues> = [
  "registrationNumber",
  "make",
  "model",
  "chassisNumber",
  "engineNumber",
];

function mismatchErrors(check: OnboardingVehicleCheck): Partial<Record<keyof VehicleValues, string>> | null {
  const paper = paperLabel(check.documentType).toLowerCase();
  if (check.reason === "plate_mismatch")
    return { registrationNumber: `The ${paper} shows a different registration number.` };
  if (check.reason !== "details_mismatch")
    return null;
  return Object.fromEntries(check.mismatchedFields
    .filter(field => MISMATCH_FIELD[field])
    .map(field => [
      MISMATCH_FIELD[field],
      `This doesn't match the ${paper}.`,
    ]));
}

type CheckAnswer = {
  vehicleCheck?: OnboardingVehicleCheck;
  vehicleChecks?: OnboardingVehicleCheck[];
} | null | undefined;

function checkOf(answer: CheckAnswer): OnboardingVehicleCheck | undefined {
  return leadingCheck(
    answer?.vehicleChecks,
    answer?.vehicleCheck,
  );
}

type VehicleModalState = {
  /** Set once the vehicle exists, including one kept after a paper was refused. */
  vehicleId: string | null;
  initial: VehicleValues | null;
  fieldErrors: Partial<Record<keyof VehicleValues, string>> | null;
  refusedPapers?: VehiclePaperErrors | null;
};

type FleetRequirementsStepProps = {
  application: OnboardingApplication;
  onBack: () => void;
  onNext: () => void;
  nextLabel?: string;
};

/**
 * Step 2 (TRU-FE-12). Vehicles one at a time or by CSV, then device requests — all
 * saved on the application as they are made. Devices are hard bound to vehicles: the
 * total requested can never exceed the vehicles added.
 */
export function FleetRequirementsStep({
  application,
  onBack,
  onNext,
  nextLabel = "Continue",
}: FleetRequirementsStepProps) {
  const id = application.id;
  const addVehicle = useAddOnboardingVehicle();
  const updateVehicle = useUpdateOnboardingVehicle();
  const uploadDocument = useUploadOnboardingApplicationDocument();
  const deleteVehicle = useDeleteOnboardingVehicle();
  const addDeviceRequest = useAddOnboardingDeviceRequest();
  const deleteDeviceRequest = useDeleteOnboardingDeviceRequest();
  const updateDeviceRequest = useUpdateOnboardingDeviceRequest();
  const saveFulfilment = useSetOnboardingFulfilment();
  const {
    confirm, dialog: confirmDialog,
  } = useConfirmDialog();

  const [
    expanded,
    setExpanded,
  ] = useState<"vehicles" | "devices" | null>(null);
  const [
    vehicleModal,
    setVehicleModal,
  ] = useState<VehicleModalState | null>(null);
  const [
    vehicleRun,
    setVehicleRun,
  ] = useState<VehicleCheckRun | null>(null);
  const closeVehicleRun = useCallback(
    () => setVehicleRun(null),
    [],
  );
  const openVehicleModal = (vehicle: OnboardingApplicationVehicle | null) => setVehicleModal({
    vehicleId: vehicle?.id ?? null,
    initial: vehicle ? vehicleToValues(vehicle) : null,
    fieldErrors: null,
  });
  const [
    uploadOpen,
    setUploadOpen,
  ] = useState(false);
  const [
    deviceModal,
    setDeviceModal,
  ] = useState<{ request: OnboardingApplication["deviceRequests"][number] | null } | null>(null);
  const [
    detail,
    setDetail,
  ] = useState<DetailState | null>(null);
  const [
    removingId,
    setRemovingId,
  ] = useState<string | null>(null);

  const vehicles = application.vehicles;
  const deviceRequests = application.deviceRequests;
  const deviceTotal = requestedDeviceTotal(application);
  const devicesLeft = Math.max(
    0,
    vehicles.length - deviceTotal,
  );
  const failedVehicles = vehicles.filter(vehicle => [
    "failed",
    "missing",
  ].includes(vehiclePapersState(
    application,
    vehicle.id,
  ).state ?? ""));
  // A vehicle with a refused or missing paper doesn't count until it is fixed or removed.
  const canProceed = vehicles.length > 0 && failedVehicles.length === 0;
  const isOwnerOperator = application.applicantType === "owner_operator";
  const atVehicleLimit = isOwnerOperator && vehicles.length >= OWNER_OPERATOR_VEHICLE_LIMIT;
  const fulfilment = useApplyDraftStore(state => state.fulfilment);
  const setFulfilment = useApplyDraftStore(state => state.setFulfilment);

  // A resumed application in a browser without the draft: show the saved pickup point.
  const savedFulfilment = application.fulfilment;
  const pickupLocations = useQuery(getPickupLocationsQueryOptions()).data?.data;
  useEffect(
    () => {
      if (savedFulfilment?.method !== "pickup" || fulfilment.store)
        return;
      const location = pickupLocations?.find(item => item.id === savedFulfilment.pickupLocationId);
      if (location) {
        setFulfilment({
          ...fulfilment,
          method: "pickup",
          state: location.state,
          area: location.area,
          store: location.id,
        });
      }
    },
    [
      savedFulfilment,
      pickupLocations,
      fulfilment,
      setFulfilment,
    ],
  );

  async function handleNext() {
    if (!canProceed)
      return;
    if (deviceTotal > 0) {
      if (!fulfilmentComplete(fulfilment)) {
        toast.error("Choose an MTN Connect Store or Service Centre for device pickup to continue.");
        return;
      }
      try {
        await saveFulfilment.mutateAsync({
          id,
          data: fulfilmentToPayload(fulfilment),
        });
      }
      catch (error) {
        toast.error((error as ServerErrorResponse).message || "Your device pickup couldn't be saved. Try again.");
        return;
      }
    }
    onNext();
  }

  /** Owner Operators stop at 10 vehicles; the design blocks Upload and Add with a toast. */
  function guardVehicleLimit(open: () => void) {
    if (atVehicleLimit) {
      toast.error(OWNER_OPERATOR_VEHICLE_LIMIT_MESSAGE);
      return;
    }
    open();
  }

  const trackUpload = (fraction: number) => {
    const sent = fraction >= 1 ? Date.now() : null;
    setVehicleRun(run => (run?.phase === "running"
      ? {
          phase: "running", uploaded: Math.min(
            1,
            fraction,
          ), sentAt: run.sentAt ?? sent,
        }
      : run));
  };

  /** A refusal keeps the vehicle and the modal, now editing it, with the contradicted details marked. */
  function refused(check: OnboardingVehicleCheck, values: VehicleValues) {
    setVehicleRun({
      phase: "done", check,
    });
    setVehicleModal({
      vehicleId: check.vehicleId,
      initial: values,
      fieldErrors: mismatchErrors(check),
      refusedPapers: { [check.documentType]: check.message },
    });
    return KEEP_VEHICLE_MODAL_OPEN;
  }

  function finished(check: OnboardingVehicleCheck | undefined) {
    setVehicleRun(check
      ? {
          phase: "done", check,
        }
      : null);
  }

  async function saveVehicle(values: VehicleValues, papers: VehiclePaperFiles) {
    const newPapers = VEHICLE_PAPERS.filter(paper => papers[paper.type]);
    const editingId = vehicleModal?.vehicleId ?? null;
    const before = vehicleModal?.initial ?? null;
    if (!editingId) {
      setVehicleRun({
        phase: "running", uploaded: 0, sentAt: null,
      });
      try {
        const res = await addVehicle.mutateAsync({
          id,
          data: vehicleToPayload(values),
          papers: papers as OnboardingVehiclePapers,
          onUploadProgress: trackUpload,
        });
        finished(checkOf(res));
        toast.success(`${values.registrationNumber} added.`);
        return;
      }
      catch (error) {
        const check = checkOf(error as CheckAnswer);
        if (check) {
          return refused(
            check,
            values,
          );
        }
        setVehicleRun(null);
        throw error;
      }
    }

    // Changed details are checked against the papers on file; a new paper is checked on its own upload.
    const rechecks = !newPapers.length && Boolean(before) && CHECKED_FIELDS.some(field => (before?.[field] ?? "") !== (values[field] ?? ""));
    if (rechecks) {
      setVehicleRun({
        phase: "running", uploaded: 1, sentAt: Date.now(),
      });
    }
    try {
      const res = await updateVehicle.mutateAsync({
        id,
        vehicleId: editingId,
        data: vehicleToPayload(values),
      });
      if (rechecks)
        finished(checkOf(res));
    }
    catch (error) {
      const check = checkOf(error as CheckAnswer);
      if (!check) {
        setVehicleRun(null);
        throw error;
      }
      if (!newPapers.length) {
        return refused(
          check,
          values,
        );
      }
    }
    for (const paper of newPapers) {
      const check = await uploadPaper(
        editingId,
        paper.type,
        papers[paper.type] as File,
      );
      if (check && check.outcome === "failed") {
        return refused(
          check,
          values,
        );
      }
    }
    toast.success("Vehicle updated.");
  }

  /** Files one paper for a vehicle that already exists and shows its check. */
  async function uploadPaper(vehicleId: string, documentType: OnboardingVehicleDocumentType, file: File): Promise<OnboardingVehicleCheck | undefined> {
    setVehicleRun({
      phase: "running", uploaded: 0, sentAt: null,
    });
    try {
      const res = await uploadDocument.mutateAsync({
        id,
        documentType,
        vehicleId,
        file,
        onUploadProgress: trackUpload,
      });
      finished(res.vehicleCheck);
      if (res.vehicleCheck?.outcome !== "failed" && vehicleModal?.vehicleId === vehicleId)
        setVehicleModal(null);
      return res.vehicleCheck;
    }
    catch (error) {
      const check = checkOf(error as CheckAnswer);
      if (check) {
        finished(check);
        return check;
      }
      setVehicleRun(null);
      toast.error((error as ServerErrorResponse).message || `The ${paperLabel(documentType).toLowerCase()} couldn't be uploaded.`);
      return undefined;
    }
  }

  async function removeVehicle(vehicle: OnboardingApplicationVehicle) {
    const hasPapers = application.documents.some(document => document.vehicleId === vehicle.id);
    const devicesAfter = vehicles.length - 1;
    if (deviceTotal > devicesAfter) {
      toast.error(`Remove a device request first: ${deviceTotal} devices can't be fitted to ${devicesAfter} vehicle${devicesAfter === 1 ? "" : "s"}.`);
      return;
    }
    if (hasPapers && !(await confirm({
      title: `Remove ${vehicle.registrationNumber}?`,
      description: "The papers you uploaded for it will be removed too.",
      confirmLabel: "Remove vehicle",
    }))) {
      return;
    }
    setRemovingId(vehicle.id);
    try {
      await deleteVehicle.mutateAsync({
        id,
        vehicleId: vehicle.id,
      });
      toast.success(`${vehicle.registrationNumber} removed.`);
    }
    catch (error) {
      toast.error((error as { message?: string }).message || "The vehicle couldn't be removed.");
    }
    finally {
      setRemovingId(null);
    }
  }

  /**
   * Adds a device request, or with `requestId` changes that one in place; when stock is
   * short, asks before placing it anyway.
   */
  const { data: supportedModels = [] } = useQuery({
    queryKey: ["supported-device-stock-models"],
    queryFn: supportedStockModels,
    enabled: deviceRequests.some(request => !!request.deviceModelId),
  });
  const {
    data: holds = [], refetch: refetchHolds,
  } = useQuery({
    queryKey: [
      "onboarding-stock-holds",
      id,
    ],
    queryFn: () => getApplicationStockHolds(id),
    enabled: deviceRequests.some(request => !!request.deviceModelId),
  });
  const holdFor = (requestId: string) => holds.find(hold => hold.requestId === requestId);
  const reduced = holds.filter(hold => hold.status === "reduced");
  const reducedByModel = [
    ...new Map(reduced.map(hold => [
      hold.modelId,
      hold,
    ])).values(),
  ].map(hold => ({
    ...hold,
    picked: reduced.filter(item => item.modelId === hold.modelId).reduce(
      (n, item) => n + item.quantity,
      0,
    ),
  }));
  const modelLabel = (id?: string | null) => {
    const model = supportedModels.find(model => model.id === id);
    return model ? `${model.manufacturer} ${model.model}` : "Device request";
  };

  async function placeDeviceRequest(data: {
    deviceModelId: string;
    quantity: number;
    useCase: string;
    notes?: string;
  }, requestId?: string) {
    const send = (body: typeof data & { confirmAvailableQuantity?: boolean }) => requestId
      ? updateDeviceRequest.mutateAsync({
          id,
          requestId,
          data: body,
        })
      : addDeviceRequest.mutateAsync({
          id,
          data: body,
        });
    const res = await send(data);
    if (res.data.requestSaved) {
      void refetchHolds();
      return (res.data as { stockHeld?: boolean }).stockHeld ? "held" as const : "saved" as const;
    }
    // Stock can't cover it and nothing was saved. Placing it anyway waits for stock.
    const shortfall = res.data as OnboardingDeviceRequestShortfall;
    // The design shows this as the Request Devices notice; stock is only known once the request is sent.
    const accepted = await confirm({
      title: modelLabel(data.deviceModelId),
      description: shortfall.availableQuantity === 0
        ? "The selected device is currently unavailable. Select another manufacturer or model, or you can join the waitlist for this device."
        : `Stock is limited: ${shortfall.availableQuantity} available, ${data.quantity} requested. Select another model or join the waitlist for the remaining devices.`,
      confirmLabel: "Join Waitlist",
    });
    if (!accepted)
      return false;
    const confirmed = await send({
      ...data,
      confirmAvailableQuantity: true,
    });
    if (!confirmed.data.requestSaved) {
      throw Object.assign(
        new Error("The request couldn't be saved. Please try again."),
        { field: "quantity" },
      );
    }
    void refetchHolds();
    return "saved" as const;
  }

  async function removeDeviceRequest(requestId: string) {
    setRemovingId(requestId);
    try {
      await deleteDeviceRequest.mutateAsync({
        id,
        requestId,
      });
      toast.success("Device request removed.");
    }
    catch (error) {
      toast.error((error as { message?: string }).message || "The request couldn't be removed.");
    }
    finally {
      setRemovingId(null);
    }
  }

  function openVehicleDetail(vehicle: OnboardingApplicationVehicle) {
    setDetail({
      title: `Vehicle · ${vehicle.registrationNumber}`,
      editing: false,
      fields: [
        {
          key: "registrationNumber", label: "Registration Number", value: vehicle.registrationNumber,
        },
        {
          key: "vehicleType", label: "Vehicle Type", value: VEHICLE_TYPE_LABELS[vehicle.vehicleType] ?? vehicle.vehicleType,
        },
        {
          key: "make", label: "Vehicle Make", value: vehicle.make,
        },
        {
          key: "model", label: "Vehicle Model", value: vehicle.model,
        },
        {
          key: "year", label: "Vehicle Year", value: vehicle.year ? String(vehicle.year) : "",
        },
        {
          key: "engineNumber", label: "Engine Number", value: vehicle.engineNumber ?? "",
        },
        {
          key: "chassisNumber", label: "Chassis Number", value: vehicle.chassisNumber ?? "",
        },
        {
          key: "color", label: "Vehicle Color", value: vehicle.color ?? "",
        },
        {
          key: "engineCapacity", label: "Engine Capacity", value: vehicle.engineCapacity ?? "",
        },
        {
          key: "odometer", label: "Odometer Reading", value: vehicle.odometerReading != null ? `${vehicle.odometerReading} km` : "",
        },
        {
          key: "purchaseType",
          label: "Type of Purchase",
          value: vehicle.purchaseType === "other"
            ? (vehicle.purchaseTypeOther ?? "Other")
            : vehicle.purchaseType ? PURCHASE_TYPE_LABELS[vehicle.purchaseType] : "",
        },
      ],
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-foreground">Fleet Requirements</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Add your vehicles and, request Tracking devices. Devices provisioned through FleetPro use
          MTN SIM connectivity.
        </p>
      </div>

      <SectionCard
        icon={<Car className="h-5 w-5 text-primary" />}
        title="Vehicles"
        description="Upload your vehicle list in bulk or add vehicles one at a time."
        count={vehicles.length}
        summary={`${vehicles.length} Vehicle${vehicles.length === 1 ? "" : "s"} Added`}
        expanded={expanded === "vehicles"}
        onToggle={() => setExpanded(expanded === "vehicles" ? null : "vehicles")}
        empty={vehicles.length === 0}
        actions={(
          <>
            <Button
              variant="outline"
              onClick={() => guardVehicleLimit(() => setUploadOpen(true))}
            >
              <Upload className="mr-2 h-4 w-4" />
              Upload Vehicles
            </Button>
            <Button
              onClick={() => guardVehicleLimit(() => openVehicleModal(null))}
            >
              <Plus className="mr-2 h-4 w-4" />
              Add Vehicle
            </Button>
          </>
        )}
      >
        {vehicles.map((vehicle) => {
          const papers = vehiclePapersState(
            application,
            vehicle.id,
          );
          return (
            <Row
              key={vehicle.id}
              primary={vehicle.registrationNumber}
              secondary={vehicleSummary(vehicle)}
              badge={papers.badge}
              badgeTone={papers.state === "review" ? undefined : "destructive"}
              removing={removingId === vehicle.id}
              onView={() => openVehicleDetail(vehicle)}
              onEdit={() => openVehicleModal(vehicle)}
              onRemove={() => void removeVehicle(vehicle)}
            />
          );
        })}
      </SectionCard>

      <SectionCard
        icon={<HardDrive className="h-5 w-5 text-primary" />}
        title="Devices"
        description="Request fleet devices from FleetPro. Devices provisioned through FleetPro use MTN SIM connectivity."
        count={deviceTotal}
        summary={`${deviceTotal} Device${deviceTotal === 1 ? "" : "s"} Requested`}
        expanded={expanded === "devices"}
        onToggle={() => setExpanded(expanded === "devices" ? null : "devices")}
        empty={deviceRequests.length === 0}
        actions={(
          <Button
            onClick={() => {
              // The API fits one device per vehicle.
              if (devicesLeft === 0) {
                toast.error(vehicles.length === 0
                  ? "Add a vehicle before requesting devices."
                  : "Every vehicle already has a device requested.");
                return;
              }
              setDeviceModal({ request: null });
            }}
          >
            Request Device
          </Button>
        )}
      >
        {deviceRequests.map(request => (
          <Row
            key={request.id}
            primary={`${modelLabel(request.deviceModelId)} · ${request.quantity} device${request.quantity === 1 ? "" : "s"}`}
            secondary={`${request.useCase} · MTN SIM connectivity`}
            badge={holdBadge(holdFor(request.id))}
            removing={removingId === request.id}
            onView={() => setDetail({
              title: `Device Request · ${request.quantity} device${request.quantity === 1 ? "" : "s"}`,
              editing: false,
              fields: [
                {
                  key: "quantity", label: "Number of Devices", value: String(request.quantity),
                },
                {
                  key: "useCase", label: "Use Case", value: request.useCase,
                },
                {
                  key: "notes", label: "Additional Notes", value: request.notes || "-",
                },
              ],
            })}
            onEdit={() => setDeviceModal({ request })}
            onRemove={() => void removeDeviceRequest(request.id)}
          />
        ))}
        {reducedByModel.map(hold => (
          <li
            key={hold.modelId}
            role="alert"
            className="px-4 py-2.5 text-sm text-foreground"
          >
            {`Someone else has paid for some of these devices; only ${hold.available} are left of the ${hold.picked} ${hold.manufacturer} ${hold.model} you picked. Change the quantity or model, or keep it and join the waitlist at payment.`}
          </li>
        ))}
        {holds.some(hold => hold.status === "held") && (
          <li className="px-4 py-2.5 text-xs text-foreground/80">
            “Assigned to you” devices are in stock now and waiting for your payment. Until you pay, someone who pays first can still take them, so we check again just before you pay.
          </li>
        )}
      </SectionCard>

      <DeviceFulfilmentCard
        value={fulfilment}
        onChange={setFulfilment}
        required={deviceTotal > 0}
      />

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-6">
        <Button
          variant="ghost"
          onClick={onBack}
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back
        </Button>
        <ApplicationSaveButton />
        <Button
          size="lg"
          className="min-w-40"
          disabled={!canProceed}
          loading={saveFulfilment.isPending}
          onClick={() => void handleNext()}
        >
          {nextLabel}
        </Button>
      </div>

      {!canProceed && (
        <p className="text-right text-xs text-muted-foreground">
          {vehicles.length === 0
            ? "Add at least one vehicle to continue. Requesting devices is optional."
            : `Fix the papers for ${failedVehicles.map(vehicle => vehicle.registrationNumber).join(", ")}: upload any that are missing, replace any that failed, or remove the vehicle.`}
        </p>
      )}

      <VehicleModal
        open={Boolean(vehicleModal)}
        initial={vehicleModal?.initial ?? null}
        fieldErrors={vehicleModal?.fieldErrors ?? null}
        refusedPapers={vehicleModal?.refusedPapers ?? null}
        paperStatuses={vehicleModal?.vehicleId
          ? Object.fromEntries(VEHICLE_PAPERS.map(paper => [
              paper.type,
              paperStatus(
                application,
                vehicleModal.vehicleId as string,
                paper.type,
              ),
            ]))
          : undefined}
        onOpenChange={open => !open && setVehicleModal(null)}
        onSubmit={(values, papers) => saveVehicle(
          values,
          papers,
        )}
      />
      <VehicleCheckDialog
        run={vehicleRun}
        onClose={closeVehicleRun}
        onEditDetails={closeVehicleRun}
        onRetry={(file) => {
          if (vehicleRun?.phase !== "done")
            return;
          void uploadPaper(
            vehicleRun.check.vehicleId,
            vehicleRun.check.documentType,
            file,
          );
        }}
      />
      <RequestDevicesModal
        open={Boolean(deviceModal)}
        initial={deviceModal?.request
          ? {
              quantity: deviceModal.request.quantity,
              deviceModelId: deviceModal.request.deviceModelId ?? "",
              useCase: deviceModal.request.useCase,
              notes: deviceModal.request.notes ?? "",
            }
          : null}
        // Editing frees the request's own devices for the new quantity.
        maxQuantity={devicesLeft + (deviceModal?.request?.quantity ?? 0)}
        onOpenChange={open => !open && setDeviceModal(null)}
        onSubmit={async (values) => {
          const data = {
            quantity: values.quantity,
            useCase: values.useCase.trim(),
            deviceModelId: values.deviceModelId,
            notes: values.notes?.trim() || undefined,
          };
          const editing = deviceModal?.request;
          const saved = await placeDeviceRequest(
            data,
            editing?.id,
          );
          if (saved === "held") {
            toast.success(
              `${data.quantity} × ${modelLabel(data.deviceModelId)} assigned to you, awaiting payment.`,
              { description: "Devices go to whoever pays first. We check again just before you pay." },
            );
          }
          else if (saved) {
            toast.success(editing ? "Device request updated." : "Device request added.");
          }
          return !!saved;
        }}
      />
      <VehicleBulkUploadModal
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        existingRegistrations={vehicles.map(vehicle => vehicle.registrationNumber)}
        vehiclesLeft={isOwnerOperator ? OWNER_OPERATOR_VEHICLE_LIMIT - vehicles.length : Infinity}
        onAdd={(data, papers) => addVehicle.mutateAsync({
          id,
          data,
          papers,
        })}
      />
      <DetailDialog
        detail={detail}
        onClose={() => setDetail(null)}
      />
      {confirmDialog}
    </div>
  );
}

function SectionCard({
  icon,
  title,
  description,
  count,
  summary,
  actions,
  expanded,
  onToggle,
  empty,
  children,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  count: number;
  summary: string;
  actions: ReactNode;
  expanded: boolean;
  onToggle: () => void;
  empty: boolean;
  children: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-border/70 bg-card/60 p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10">
            {icon}
          </span>
          <div>
            <h3 className="flex items-center gap-2 text-base font-semibold text-foreground">
              {title}
              {count > 0 && (
                <Badge
                  variant="secondary"
                  className="rounded-full"
                >
                  {count}
                </Badge>
              )}
            </h3>
            <p className="mt-1 max-w-md text-xs text-muted-foreground">{description}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">{actions}</div>
      </div>

      <div className="mt-4 flex items-center justify-between rounded-xl border border-border/60 bg-muted/30 px-4 py-2.5">
        <span className="text-sm font-medium text-foreground">{summary}</span>
        <Button
          variant="ghost"
          size="sm"
          disabled={empty}
          onClick={onToggle}
        >
          View Details
          <ChevronDown
            className={cn(
              "ml-1 h-4 w-4 transition-transform",
              expanded && "rotate-180",
            )}
          />
        </Button>
      </div>

      {expanded && !empty && (
        <ul className="mt-3 divide-y divide-border/60 rounded-xl border border-border/60">
          {children}
        </ul>
      )}
    </div>
  );
}

function holdBadge(hold?: {
  status: "held" | "reduced" | "not_held"; available: number;
}) {
  if (!hold)
    return "Requested";
  if (hold.status === "held")
    return "Assigned to you · awaiting payment";
  if (hold.status === "reduced")
    return `Only ${hold.available} left`;
  return "Waitlist";
}

function Row({
  primary,
  secondary,
  badge,
  badgeTone,
  removing,
  onView,
  onEdit,
  onRemove,
}: {
  primary: string;
  secondary: string;
  badge?: string;
  badgeTone?: "destructive";
  removing?: boolean;
  onView: () => void;
  onEdit?: () => void;
  onRemove: () => void;
}) {
  return (
    <li className="flex items-center justify-between gap-3 px-4 py-2.5">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-foreground">{primary}</p>
        <p className="truncate text-xs text-muted-foreground">{secondary}</p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {badge && (
          <Badge
            variant="outline"
            className={cn(
              "rounded-full text-[10px]",
              badgeTone === "destructive" && "border-destructive/40 text-destructive",
            )}
          >
            {badge}
          </Badge>
        )}
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="View details"
          onClick={onView}
        >
          <Eye className="h-4 w-4 text-muted-foreground" />
        </Button>
        {onEdit && (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Edit details"
            onClick={onEdit}
          >
            <Pencil className="h-4 w-4 text-muted-foreground" />
          </Button>
        )}
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Remove"
          loading={removing}
          onClick={onRemove}
        >
          <Trash2 className="h-4 w-4 text-muted-foreground" />
        </Button>
      </div>
    </li>
  );
}
