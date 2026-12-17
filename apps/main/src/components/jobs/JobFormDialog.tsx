import type { LatLngTuple } from "leaflet";
import type { LucideIcon } from "lucide-react";
import type { MapLocation } from "@/components/maps/MapLocationInput";
import type { RoutePreviewMapMarker } from "@/components/maps/RoutePreviewMap";
import type { JobFormPrefill } from "@/features/jobs/utils/jobPayload";
import type { Job } from "@/types";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouteMatrix } from "@truckmoov/api/dispatch";
import {
  formatHumanDuration, formatTimeInTimezone, formatWithPattern, toDate, toDateTimeInputValue,
} from "@truckmoov/app-core/utils/time-utils";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  ClipboardList,
  Clock,
  MapPin,
  Navigation,
  Package,
  Paperclip,
  Plus,
  Route,
  ShieldAlert,
  Truck,
  Wrench,
  X,
} from "lucide-react";
import {
  useEffect, useMemo, useState,
} from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { MapLocationInput } from "@/components/maps/MapLocationInput";
import { RoutePreviewMap } from "@/components/maps/RoutePreviewMap";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { Checkbox } from "@/components/shadcn/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/shadcn/form";
import { Input } from "@/components/shadcn/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn/select";
import { Separator } from "@/components/shadcn/separator";
import { Switch } from "@/components/shadcn/switch";
import { Textarea } from "@/components/shadcn/textarea";
import { useCurrency } from "@/contexts/CurrencyContext";
import { useRoadRoutes } from "@/features/jobs/hooks/useRoadRoutes";
import {
  isPackageUnit, quantityLabel,
} from "@/features/jobs/utils/jobCargo";
import {
  bestStopOrder, routeCost,
} from "@/features/jobs/utils/stopOrder";
import { cn } from "@/lib/utils";
import { EVEN_WITH_FIELD_ERRORS } from "@/lib/zodChecks";
import {
  ANY_VEHICLE_TYPE,
  CARGO_CATEGORIES,
  CARGO_UNITS,
  EQUIPMENT_OPTIONS,
  MAX_FILE_BYTES,
  SPECIAL_HANDLING,
  VEHICLE_TYPES,
} from "./jobFormOptions";
import {
  estimateRoute,
  locationError,
  pickerValue,
} from "./jobLocation";

// Everything the wizard collects beyond the core fields flows into `metadata`
// and `attachmentFiles`. The Jobs page turns them into the dispatch payload
// (features/jobs/utils/jobPayload.ts) and uploads the files after the job is saved.

const jobSchema = z.object({
  reference: z.string().min(3).max(50),
  pickupAddress: z.string().min(
    1,
    "Pickup address is required. Search and select a location.",
  ).min(
    5,
    "Enter a full pickup address",
  ).max(200),
  pickupLat: z.coerce.number<number>().min(-90).max(90),
  pickupLng: z.coerce.number<number>().min(-180).max(180),
  deliveryAddress: z.string().min(
    1,
    "Delivery address is required. Search and select a location.",
  ).min(
    5,
    "Enter a full delivery address",
  ).max(200),
  deliveryLat: z.coerce.number<number>().min(-90).max(90),
  deliveryLng: z.coerce.number<number>().min(-180).max(180),
  cargoType: z.string().max(100).optional(),
  cargoWeight: z.coerce.number<number>().positive("Enter a quantity above 0"),
  cargoDescription: z.string().max(500).optional(),
  amount: z.coerce.number<number>().min(
    1,
    "Enter the job amount",
  ),
  startDate: z.string().min(
    1,
    "Start date required",
  ),
  deadline: z.string().min(
    1,
    "Deadline required",
  ),
  priority: z.enum([
    "low",
    "normal",
    "high",
    "urgent",
  ]),
  cargoCategory: z.string().optional(),
  cargoCategoryOther: z.string().optional(),
  packagesCount: z.coerce.number<number>().min(0).optional(),
  cargoUnit: z.string().optional(),
  cargoValue: z.coerce.number<number>().min(0).optional(),
  vehicleType: z.string().optional(),
}).superRefine(
  (data, ctx) => {
    for (const key of [
      "pickup",
      "delivery",
    ] as const) {
      const message = locationError(
        data[`${key}Address`],
        data[`${key}Lat`],
        data[`${key}Lng`],
      );
      if (message) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom, message, path: [`${key}Address`],
        });
      }
    }
  },
  EVEN_WITH_FIELD_ERRORS,
);

type JobFormData = z.infer<typeof jobSchema>;

type LocationDetails = {
  include: boolean;
  contactName?: string;
  companyName?: string;
  contactPhone?: string;
  date?: string;
  timeFrom?: string;
  timeTo?: string;
  instructions?: string;
};

type DetailKey = "contactName" | "companyName" | "contactPhone" | "date" | "timeFrom" | "timeTo";

const DIMENSION_FIELDS = [
  [
    "length",
    "Length (cm)",
  ],
  [
    "width",
    "Width (cm)",
  ],
  [
    "height",
    "Height (cm)",
  ],
] as const;

type StopKind = "simple" | "pickup-delivery";

type IntermediateStop = {
  id: string;
  kind: StopKind;
  address: string;
  lat: number;
  lng: number;
  details: LocationDetails;
  pickupAddress: string;
  pickupLat: number;
  pickupLng: number;
  pickupDetails: LocationDetails;
  deliveryAddress: string;
  deliveryLat: number;
  deliveryLng: number;
  deliveryDetails: LocationDetails;
};

type Dimensions = {
  length?: number; width?: number; height?: number;
};

export type JobFormSubmitData = JobFormData & {
  stops: Array<{
    address: string;
    latitude: number;
    longitude: number;
    contact_name?: string;
    contact_phone?: string;
    notes?: string;
  }>;
  metadata: Record<string, unknown>;
  attachmentFiles: File[];
};

/** The job as the wizard shows it: the legacy shape plus what the old shape cannot hold. */
/** The arrival time, with the date when it is not today. */
function etaText(eta: Date) {
  const time = formatTimeInTimezone(eta);
  return eta.toDateString() === new Date().toDateString()
    ? time
    : `${formatWithPattern(
      eta,
      "MMM d",
    )}, ${time}`;
}

export type JobFormJob = Omit<Job, "deadline"> & {
  /** Unset when the saved job has no deadline, so the field opens empty. */
  deadline?: Date | string;
  priority?: JobFormData["priority"];
  prefill?: JobFormPrefill;
};

type JobFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  job?: JobFormJob | null;
  onSubmit: (data: JobFormSubmitData) => void;
  isSubmitting?: boolean;
};

type JobRoutePoint = {
  /** The stop's id, with ":pickup" or ":delivery" for a pickup & delivery stop; "" for the main ends. */
  key: string;
  lat: number;
  lng: number;
  label: string;
  type: "pickup" | "stop" | "intermediate-pickup" | "intermediate-delivery" | "delivery";
  /** Moves the point when its pin is dragged. */
  move: (lat: number, lng: number) => void;
};

const POINT_COLORS: Record<JobRoutePoint["type"], string> = {
  "pickup": "#22c55e",
  "stop": "#f59e0b",
  "intermediate-pickup": "#3b82f6",
  "intermediate-delivery": "#a855f7",
  "delivery": "#ef4444",
};

const STEPS = [
  {
    id: 1, label: "Locations", icon: MapPin,
  },
  {
    id: 2, label: "Details", icon: ClipboardList,
  },
  {
    id: 3, label: "Review", icon: Check,
  },
] as const;

/** Puts the middle items in the optimised visiting order, or leaves them as entered when the stops changed since. */
function inRouteOrder<T extends { key: string }>(items: T[], order: string[] | null) {
  if (!order || order.length !== items.length || !items.every(item => order.includes(item.key)))
    return items;
  return [...items].sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
}

function generateReference() {
  return `JOB-${Date.now().toString(36).toUpperCase()}`;
}

function emptyDetails(): LocationDetails {
  return { include: false };
}

function makeStop(kind: StopKind): IntermediateStop {
  return {
    id: crypto.randomUUID(),
    kind,
    address: "", lat: 0, lng: 0, details: emptyDetails(),
    pickupAddress: "", pickupLat: 0, pickupLng: 0, pickupDetails: emptyDetails(),
    deliveryAddress: "", deliveryLat: 0, deliveryLng: 0, deliveryDetails: emptyDetails(),
  };
}

export function JobFormDialog({
  open, onOpenChange, job, onSubmit, isSubmitting = false,
}: JobFormDialogProps) {
  const isEditing = !!job;
  const { format: formatCurrency } = useCurrency();
  const [
    step,
    setStep,
  ] = useState(1);
  const [
    stops,
    setStops,
  ] = useState<IntermediateStop[]>([]);
  const [
    pickupDetails,
    setPickupDetails,
  ] = useState<LocationDetails>(emptyDetails);
  const [
    deliveryDetails,
    setDeliveryDetails,
  ] = useState<LocationDetails>(emptyDetails);

  const [
    dimensionsOn,
    setDimensionsOn,
  ] = useState(false);
  const [
    dimensions,
    setDimensions,
  ] = useState<Dimensions>({});
  const [
    specialHandlingOn,
    setSpecialHandlingOn,
  ] = useState(false);
  const [
    specialHandling,
    setSpecialHandling,
  ] = useState<string[]>([]);
  const [
    specialHandlingOther,
    setSpecialHandlingOther,
  ] = useState("");
  const [
    equipmentOn,
    setEquipmentOn,
  ] = useState(false);
  const [
    equipment,
    setEquipment,
  ] = useState<string[]>([]);
  const [
    equipmentOther,
    setEquipmentOther,
  ] = useState("");
  const [
    attachments,
    setAttachments,
  ] = useState<File[]>([]);
  const [
    showStopErrors,
    setShowStopErrors,
  ] = useState(false);
  const [
    routeOrder,
    setRouteOrder,
  ] = useState<string[] | null>(null);
  const routeMatrix = useRouteMatrix();

  const form = useForm<JobFormData>({
    resolver: zodResolver(jobSchema),
    defaultValues: {
      reference: generateReference(),
      pickupAddress: "", pickupLat: 0, pickupLng: 0,
      deliveryAddress: "", deliveryLat: 0, deliveryLng: 0,
      cargoType: "", cargoWeight: 0, cargoDescription: "",
      amount: 0, startDate: "", deadline: "", priority: "normal",
      cargoCategory: "", cargoCategoryOther: "",
      packagesCount: undefined, cargoUnit: "kg", cargoValue: undefined,
      vehicleType: ANY_VEHICLE_TYPE,
    },
  });

  useEffect(
    () => {
      if (!open)
        return;
      setStep(1);
      setStops([]);
      setRouteOrder(null);
      setPickupDetails(emptyDetails());
      setDeliveryDetails(emptyDetails());
      setDimensionsOn(false);
      setDimensions({});
      setSpecialHandlingOn(false);
      setSpecialHandling([]);
      setSpecialHandlingOther("");
      setEquipmentOn(false);
      setEquipment([]);
      setEquipmentOther("");
      setAttachments([]);
      setShowStopErrors(false);
      if (job) {
        const prefill = job.prefill;
        const jobStops = (job as Job & {
          stops?: Array<{
            address?: string; latitude?: number; longitude?: number; lat?: number; lng?: number;
          }>;
        }).stops ?? [];
        form.reset({
          reference: job.reference,
          pickupAddress: job.pickup.address,
          pickupLat: job.pickup.lat, pickupLng: job.pickup.lng,
          deliveryAddress: job.delivery.address,
          deliveryLat: job.delivery.lat, deliveryLng: job.delivery.lng,
          cargoType: job.cargo.type,
          cargoWeight: job.cargo.weight,
          cargoDescription: job.cargo.description,
          amount: job.amount,
          startDate: prefill?.startDate ? toDateTimeInputValue(prefill.startDate) : "",
          deadline: toDateTimeInputValue(job.deadline),
          priority: job.priority ?? "normal",
          cargoCategory: prefill?.cargoCategory ?? "", cargoCategoryOther: prefill?.cargoCategoryOther ?? "",
          packagesCount: prefill?.packagesCount, cargoUnit: prefill?.cargoUnit ?? "kg", cargoValue: prefill?.cargoValue,
          vehicleType: prefill?.vehicleType ?? ANY_VEHICLE_TYPE,
        });
        if (prefill) {
          setPickupDetails(prefill.pickupDetails);
          setDeliveryDetails(prefill.deliveryDetails);
          if (prefill.dimensions) {
            setDimensionsOn(true);
            setDimensions(prefill.dimensions);
          }
          if (prefill.specialHandling.length > 0) {
            setSpecialHandlingOn(true);
            setSpecialHandling(prefill.specialHandling);
            setSpecialHandlingOther(prefill.specialHandlingOther);
          }
          if (prefill.equipment.length > 0) {
            setEquipmentOn(true);
            setEquipment(prefill.equipment);
            setEquipmentOther(prefill.equipmentOther);
          }
          const restored = prefill.stops.map(stop => stop.kind === "simple"
            ? {
                ...makeStop("simple"),
                address: stop.address,
                lat: stop.lat,
                lng: stop.lng,
                details: stop.details,
              }
            : {
                ...makeStop("pickup-delivery"),
                pickupAddress: stop.pickup.address,
                pickupLat: stop.pickup.lat,
                pickupLng: stop.pickup.lng,
                pickupDetails: stop.pickup.details,
                deliveryAddress: stop.delivery.address,
                deliveryLat: stop.delivery.lat,
                deliveryLng: stop.delivery.lng,
                deliveryDetails: stop.delivery.details,
              });
          setStops(restored);
          // Keep the saved (possibly optimised) visiting order rather than pair by pair.
          setRouteOrder(prefill.stopVisitOrder.map((key) => {
            const [
              row,
              half,
            ] = key.split(":");
            const id = restored[Number(row)].id;
            return half ? `${id}:${half}` : id;
          }));
        }
        else {
          setStops(jobStops.map(stop => ({
            ...makeStop("simple"),
            address: stop.address ?? "",
            lat: stop.latitude ?? stop.lat ?? 0,
            lng: stop.longitude ?? stop.lng ?? 0,
          })));
        }
      }
      else {
        form.reset({
          reference: generateReference(),
          pickupAddress: "", pickupLat: 0, pickupLng: 0,
          deliveryAddress: "", deliveryLat: 0, deliveryLng: 0,
          cargoType: "", cargoWeight: 0, cargoDescription: "",
          amount: 0, startDate: "", deadline: "", priority: "normal",
          cargoCategory: "", cargoCategoryOther: "",
          packagesCount: undefined, cargoUnit: "kg", cargoValue: undefined,
          vehicleType: ANY_VEHICLE_TYPE,
        });
      }
    },
    [
      open,
      job,
      form,
    ],
  );

  const values = form.watch();

  const pickupValue = useMemo<MapLocation>(
    () => pickerValue(
      values.pickupAddress || "",
      values.pickupLat || 0,
      values.pickupLng || 0,
    ),
    [
      values.pickupAddress,
      values.pickupLat,
      values.pickupLng,
    ],
  );

  const deliveryValue = useMemo<MapLocation>(
    () => pickerValue(
      values.deliveryAddress || "",
      values.deliveryLat || 0,
      values.deliveryLng || 0,
    ),
    [
      values.deliveryAddress,
      values.deliveryLat,
      values.deliveryLng,
    ],
  );

  const routePoints: JobRoutePoint[] = useMemo(
    () => {
      const moveEnd = (key: "pickup" | "delivery") => (lat: number, lng: number) => {
        form.setValue(
          `${key}Lat`,
          lat,
          { shouldValidate: true },
        );
        form.setValue(
          `${key}Lng`,
          lng,
          { shouldValidate: true },
        );
      };
      const moveStop = (id: string, prefix: "" | "pickup" | "delivery") => (lat: number, lng: number) =>
        setStops(p => p.map(s => s.id !== id
          ? s
          : prefix === ""
            ? {
                ...s, lat, lng,
              }
            : {
                ...s, [`${prefix}Lat`]: lat, [`${prefix}Lng`]: lng,
              }));
      const arr: JobRoutePoint[] = [];
      if (pickupValue.lat && pickupValue.lng) {
        arr.push({
          key: "", lat: pickupValue.lat, lng: pickupValue.lng, label: pickupValue.address, type: "pickup", move: moveEnd("pickup"),
        });
      }
      const middle: JobRoutePoint[] = [];
      stops.forEach((s) => {
        if (s.kind === "simple" && s.lat && s.lng) {
          middle.push({
            key: s.id, lat: s.lat, lng: s.lng, label: s.address, type: "stop", move: moveStop(
              s.id,
              "",
            ),
          });
        }
        else if (s.kind === "pickup-delivery") {
          if (s.pickupLat && s.pickupLng) {
            middle.push({
              key: `${s.id}:pickup`, lat: s.pickupLat, lng: s.pickupLng, label: s.pickupAddress || "Intermediate pickup", type: "intermediate-pickup", move: moveStop(
                s.id,
                "pickup",
              ),
            });
          }
          if (s.deliveryLat && s.deliveryLng) {
            middle.push({
              key: `${s.id}:delivery`, lat: s.deliveryLat, lng: s.deliveryLng, label: s.deliveryAddress || "Intermediate delivery", type: "intermediate-delivery", move: moveStop(
                s.id,
                "delivery",
              ),
            });
          }
        }
      });
      arr.push(...inRouteOrder(
        middle,
        routeOrder,
      ));
      if (deliveryValue.lat && deliveryValue.lng) {
        arr.push({
          key: "", lat: deliveryValue.lat, lng: deliveryValue.lng, label: deliveryValue.address, type: "delivery", move: moveEnd("delivery"),
        });
      }
      return arr;
    },
    [
      pickupValue,
      deliveryValue,
      stops,
      routeOrder,
      form,
    ],
  );

  const mapWaypoints = useMemo<LatLngTuple[]>(
    () => routePoints.map(p => [
      p.lat,
      p.lng,
    ]),
    [routePoints],
  );
  const roadRoutes = useRoadRoutes(mapWaypoints);

  // The chosen truck route's distance and drive time, shown above the map and kept with the job.
  // Straight-line legs at 50 km/h stand in only when road routing fails. The ETA counts from the
  // scheduled start, or from now until one is picked.
  const routeEstimate = useMemo(
    () => {
      const start = toDate(values.startDate)?.getTime() ?? Date.now();
      const road = roadRoutes.selectedRoute;
      if (road) {
        return {
          km: road.distanceKm,
          minutes: road.durationMinutes,
          eta: new Date(start + road.durationMinutes * 60_000),
          straightLine: false,
        };
      }
      const straight = roadRoutes.error ? estimateRoute(
        routePoints,
        start,
      ) : null;
      return straight ? {
        ...straight, straightLine: true,
      } : null;
    },
    [
      roadRoutes.selectedRoute,
      roadRoutes.error,
      routePoints,
      values.startDate,
    ],
  );

  const optimizeStopOrder = async () => {
    const points = routePoints;
    if (points[0]?.type !== "pickup" || points.at(-1)?.type !== "delivery") {
      toast.error("Set the pickup and delivery before optimising.");
      return;
    }
    if (points.length > 12) {
      toast.error("Optimising handles up to 10 intermediate stops.");
      return;
    }
    try {
      const { data: matrix } = await routeMatrix.mutateAsync({
        data: {
          points: points.map(p => ({
            latitude: p.lat, longitude: p.lng,
          })),
        },
      });
      const dist = matrix.distances_km.map(row => row.map(km => km ?? Number.POSITIVE_INFINITY));
      const precedence: Array<[number, number]> = [];
      points.forEach((p, i) => {
        if (p.type !== "intermediate-pickup")
          return;
        const delivery = points.findIndex(q => q.key === p.key.replace(
          /:pickup$/,
          ":delivery",
        ));
        if (delivery >= 0) {
          precedence.push([
            i,
            delivery,
          ]);
        }
      });
      const current = points.map((_, i) => i);
      const best = bestStopOrder(
        dist,
        precedence,
      );
      const saved = routeCost(
        dist,
        current,
      ) - routeCost(
        dist,
        best,
      );
      if (!(saved > 0.5)) {
        toast.success("The stops are already in the shortest order.");
        return;
      }
      setRouteOrder(best.slice(
        1,
        -1,
      ).map(i => points[i].key));
      toast.success(Number.isFinite(saved)
        ? `Stops reordered: ${Math.round(saved).toLocaleString()} km shorter.`
        : "Stops reordered so every leg has a road route.");
    }
    catch {
      toast.error("Could not optimise the stop order right now.");
    }
  };
  const canOptimize = routePoints.filter(p => p.type !== "pickup" && p.type !== "delivery").length >= 2;

  // Stops whose contact details are switched on and filled, in route order, for the Review step.
  const reviewDetails = useMemo(
    () => {
      const filled = (d: LocationDetails) => d.include && [
        d.contactName,
        d.companyName,
        d.contactPhone,
        d.date,
        d.timeFrom,
        d.timeTo,
        d.instructions,
      ].some(v => v?.trim());
      const rows: Array<{
        label: string; address: string; details: LocationDetails;
      }> = [];
      const add = (label: string, address: string, details: LocationDetails) => {
        if (filled(details)) {
          rows.push({
            label, address, details,
          });
        }
      };
      add(
        "Pickup",
        values.pickupAddress,
        pickupDetails,
      );
      stops.forEach((s, i) => {
        if (s.kind === "simple") {
          add(
            `Intermediate Stop ${i + 1}`,
            s.address,
            s.details,
          );
          return;
        }
        add(
          `Intermediate Stop ${i + 1} – Pickup`,
          s.pickupAddress,
          s.pickupDetails,
        );
        add(
          `Intermediate Stop ${i + 1} – Delivery`,
          s.deliveryAddress,
          s.deliveryDetails,
        );
      });
      add(
        "Delivery",
        values.deliveryAddress,
        deliveryDetails,
      );
      return rows;
    },
    [
      values.pickupAddress,
      values.deliveryAddress,
      pickupDetails,
      deliveryDetails,
      stops,
    ],
  );

  const mapMarkers = useMemo<RoutePreviewMapMarker[]>(
    () => routePoints.map(point => ({
      position: [
        point.lat,
        point.lng,
      ] as LatLngTuple,
      label: point.label,
      color: POINT_COLORS[point.type],
      onDragEnd: ({
        lat, lng,
      }) => point.move(
        lat,
        lng,
      ),
    })),
    [routePoints],
  );

  const typeAddress = (key: "pickup" | "delivery") => (text: string) => {
    form.setValue(
      `${key}Address`,
      text,
    );
    form.setValue(
      `${key}Lat`,
      0,
    );
    form.setValue(
      `${key}Lng`,
      0,
    );
  };

  const pickLocation = (key: "pickup" | "delivery") => (v: MapLocation) => {
    form.setValue(
      `${key}Lat`,
      v.lat,
    );
    form.setValue(
      `${key}Lng`,
      v.lng,
    );
    form.setValue(
      `${key}Address`,
      v.address,
    );
    // Validate once all three are set, or the resolver sees a half-updated pick.
    void form.trigger([
      `${key}Address`,
      `${key}Lat`,
      `${key}Lng`,
    ]);
  };

  const stopHasError = (s: IntermediateStop) => s.kind === "simple"
    ? Boolean(locationError(
        s.address,
        s.lat,
        s.lng,
      ))
    : Boolean(locationError(
        s.pickupAddress,
        s.pickupLat,
        s.pickupLng,
      ) || locationError(
        s.deliveryAddress,
        s.deliveryLat,
        s.deliveryLng,
      ));

  const handleNext = async () => {
    if (step === 1) {
      const ok = await form.trigger([
        "pickupAddress",
        "pickupLat",
        "pickupLng",
        "deliveryAddress",
        "deliveryLat",
        "deliveryLng",
      ]);
      setShowStopErrors(true);
      const v = form.getValues();
      const badEnds = Boolean(locationError(
        v.pickupAddress,
        v.pickupLat,
        v.pickupLng,
      ) || locationError(
        v.deliveryAddress,
        v.deliveryLat,
        v.deliveryLng,
      ));
      if (!ok || badEnds || stops.some(stopHasError))
        return;
      setStep(2);
    }
    else if (step === 2) {
      const ok = await form.trigger([
        "priority",
        "amount",
        "cargoWeight",
        "startDate",
        "deadline",
      ]);
      if (!ok)
        return;
      setStep(3);
    }
  };

  const handleBack = () => setStep(s => Math.max(
    1,
    s - 1,
  ));

  const handleFinalSubmit = (data: JobFormData) => {
    if (stops.some(stopHasError)) {
      setShowStopErrors(true);
      setStep(1);
      return;
    }
    const metadata: Record<string, unknown> = {
      priority: data.priority,
      cargoCategory: data.cargoCategory === "Other" ? data.cargoCategoryOther : data.cargoCategory,
      packagesCount: data.packagesCount,
      cargoUnit: data.cargoUnit,
      cargoValue: data.cargoValue,
      vehicleType: data.vehicleType,
      dimensions: dimensionsOn ? dimensions : undefined,
      specialHandling: specialHandlingOn ? specialHandling : undefined,
      specialHandlingOther: specialHandlingOn && specialHandling.includes("Other") ? specialHandlingOther : undefined,
      equipment: equipmentOn ? equipment : undefined,
      equipmentOther: equipmentOn && equipment.includes("Other") ? equipmentOther : undefined,
      pickupDetails: pickupDetails.include ? pickupDetails : undefined,
      deliveryDetails: deliveryDetails.include ? deliveryDetails : undefined,
      stops: stops.map(s => ({
        kind: s.kind,
        ...(s.kind === "simple"
          ? {
              address: s.address, lat: s.lat, lng: s.lng, details: s.details.include ? s.details : undefined,
            }
          : {
              pickupAddress: s.pickupAddress, pickupLat: s.pickupLat, pickupLng: s.pickupLng,
              pickupDetails: s.pickupDetails.include ? s.pickupDetails : undefined,
              deliveryAddress: s.deliveryAddress, deliveryLat: s.deliveryLat, deliveryLng: s.deliveryLng,
              deliveryDetails: s.deliveryDetails.include ? s.deliveryDetails : undefined,
            }),
      })),
      attachments: attachments.map(f => ({
        name: f.name, size: f.size, type: f.type,
      })),
      routeMetrics: routeEstimate
        ? {
            km: routeEstimate.km, minutes: routeEstimate.minutes, eta: routeEstimate.eta.toISOString(),
          }
        : null,
    };
    const keyedStops = stops.flatMap((s) => {
      if (s.kind === "simple" && s.address.trim()) {
        return [
          {
            key: s.id, address: s.address, latitude: s.lat, longitude: s.lng,
          },
        ];
      }
      const out: Array<{
        key: string; address: string; latitude: number; longitude: number;
      }> = [];
      if (s.pickupAddress.trim()) {
        out.push({
          key: `${s.id}:pickup`, address: s.pickupAddress, latitude: s.pickupLat, longitude: s.pickupLng,
        });
      }
      if (s.deliveryAddress.trim()) {
        out.push({
          key: `${s.id}:delivery`, address: s.deliveryAddress, latitude: s.deliveryLat, longitude: s.deliveryLng,
        });
      }
      return out;
    });
    // Sent in visiting order: an optimised route can interleave pickups and deliveries.
    const visiting = inRouteOrder(
      keyedStops,
      routeOrder,
    );
    const flatStops = visiting.map(({
      key: _key, ...stop
    }) => stop);
    // Positions in the entered flat list, in visiting order, so buildStopsPayload (which reads
    // the stop groups above for their contact details) sends them in the same order.
    metadata.stopOrder = visiting.map(stop => keyedStops.indexOf(stop));
    onSubmit({
      ...data,
      cargoType: typeof metadata.cargoCategory === "string" ? metadata.cargoCategory : data.cargoType,
      stops: flatStops,
      metadata,
      attachmentFiles: attachments,
    });
  };

  const addStop = (kind: StopKind) => setStops(p => [
    ...p,
    makeStop(kind),
  ]);
  const removeStop = (id: string) => setStops(p => p.filter(s => s.id !== id));
  const patchStop = (id: string, patch: Partial<IntermediateStop>) =>
    setStops(p => p.map(s => s.id === id ? {
      ...s, ...patch,
    } : s));

  const toggleMulti = (list: string[], setter: (v: string[]) => void, value: string) => setter(list.includes(value) ? list.filter(v => v !== value) : [
    ...list,
    value,
  ]);

  const handleFileAdd = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    const kept = files.filter(f => f.size <= MAX_FILE_BYTES);
    if (kept.length !== files.length)
      toast.error("Files over 3 MB were skipped.");
    setAttachments(prev => [
      ...prev,
      ...kept,
    ]);
    e.target.value = "";
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
    >
      <DialogContent className="sm:max-w-[980px] max-h-[92vh] overflow-y-auto bg-card border-border p-5">
        <DialogHeader>
          <DialogTitle className="text-xl">
            {isEditing ? "Edit Job" : "Create New Job"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update the shipment details across the steps below."
              : "Plan a new shipment in three quick steps, locations, details, then review."}
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center justify-between gap-1 py-1">
          {STEPS.map((s, idx) => {
            const isActive = step === s.id;
            const isComplete = step > s.id;
            const Icon = s.icon;
            return (
              <div
                key={s.id}
                className="flex items-center flex-1"
              >
                <div className="flex items-center gap-2">
                  <div className={cn(
                    "h-8 w-8 rounded-full flex items-center justify-center border-2 transition-all shrink-0",
                    isActive && "bg-primary text-primary-foreground border-primary shadow-sm shadow-primary/20",
                    isComplete && "bg-primary/20 text-primary border-primary",
                    !isActive && !isComplete && "bg-muted text-muted-foreground border-border",
                  )}
                  >
                    {isComplete ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                  </div>
                  <div className="hidden sm:block leading-tight">
                    <p className={cn(
                      "text-xs font-medium",
                      isActive ? "text-foreground" : isComplete ? "text-foreground/80" : "text-muted-foreground",
                    )}
                    >
                      {s.id}
                      .
                      {" "}
                      {s.label}
                    </p>
                  </div>
                </div>
                {idx < STEPS.length - 1 && (
                  <div className={cn(
                    "flex-1 h-0.5 mx-2 transition-colors",
                    step > s.id ? "bg-primary" : "bg-border",
                  )}
                  />
                )}
              </div>
            );
          })}
        </div>

        <Separator />

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(handleFinalSubmit)}
            className="space-y-5"
          >
            {/* STEP 1 — LOCATIONS */}
            {step === 1 && (
              <div className="space-y-4">
                <div>
                  <h3 className="font-semibold text-base flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-primary" />
                    Step 1 · Locations
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Build the route: pickup, delivery, and any intermediate stops.
                    Contact details, dates, and time windows are collected in Step 2.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="p-3 rounded-md bg-muted/30 border border-border/50">
                    <MapLocationInput
                      label="Pickup address"
                      pinInLabel
                      error={form.formState.errors.pickupAddress?.message}
                      placeholder="e.g. Apapa Port, Lagos"
                      pinColor="#22c55e"
                      nigeriaOnly
                      embedded
                      value={pickupValue}
                      text={values.pickupAddress}
                      onTextChange={typeAddress("pickup")}
                      onLocationSelect={pickLocation("pickup")}
                    />
                  </div>
                  <div className="p-3 rounded-md bg-muted/30 border border-border/50">
                    <MapLocationInput
                      label="Delivery address"
                      pinInLabel
                      error={form.formState.errors.deliveryAddress?.message}
                      placeholder="e.g. Wuse Zone 5, Abuja"
                      pinColor="#ef4444"
                      nigeriaOnly
                      embedded
                      value={deliveryValue}
                      text={values.deliveryAddress}
                      onTextChange={typeAddress("delivery")}
                      onLocationSelect={pickLocation("delivery")}
                    />
                  </div>
                </div>

                {stops.length > 0 && (
                  <div className="space-y-3 p-3 rounded-md bg-muted/30 border border-border/50">
                    <p className="text-xs font-medium uppercase text-muted-foreground tracking-wide">
                      Intermediate stops
                    </p>
                    {stops.map((s, idx) => (
                      <div
                        key={s.id}
                        className="space-y-2 p-3 rounded-md bg-background/60 border border-border/60"
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-muted-foreground">
                            Stop
                            {" "}
                            {idx + 1}
                          </span>
                          <div className="flex-1" />
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => removeStop(s.id)}
                            className="bg-transparent border-destructive/60 text-destructive hover:bg-destructive/10 hover:text-destructive"
                          >
                            Remove
                          </Button>
                        </div>
                        {/* New stops are pickup and delivery only (design); quick stops saved on older jobs still edit here. */}
                        {s.kind === "simple"
                          ? (
                              <MapLocationInput
                                placeholder="Search stop location"
                                pinColor="#f59e0b"
                                pinInLabel
                                nigeriaOnly
                                embedded
                                error={showStopErrors ? locationError(
                                  s.address,
                                  s.lat,
                                  s.lng,
                                ) : undefined}
                                value={pickerValue(
                                  s.address,
                                  s.lat,
                                  s.lng,
                                )}
                                text={s.address}
                                onTextChange={address => patchStop(
                                  s.id,
                                  {
                                    address, lat: 0, lng: 0,
                                  },
                                )}
                                onLocationSelect={v => patchStop(
                                  s.id,
                                  {
                                    address: v.address, lat: v.lat, lng: v.lng,
                                  },
                                )}
                              />
                            )
                          : (
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <MapLocationInput
                                  placeholder="Search pickup location"
                                  pinColor="#3b82f6"
                                  pinInLabel
                                  nigeriaOnly
                                  embedded
                                  error={showStopErrors ? locationError(
                                    s.pickupAddress,
                                    s.pickupLat,
                                    s.pickupLng,
                                  ) : undefined}
                                  value={pickerValue(
                                    s.pickupAddress,
                                    s.pickupLat,
                                    s.pickupLng,
                                  )}
                                  text={s.pickupAddress}
                                  onTextChange={pickupAddress => patchStop(
                                    s.id,
                                    {
                                      pickupAddress, pickupLat: 0, pickupLng: 0,
                                    },
                                  )}
                                  onLocationSelect={v => patchStop(
                                    s.id,
                                    {
                                      pickupAddress: v.address, pickupLat: v.lat, pickupLng: v.lng,
                                    },
                                  )}
                                />
                                <MapLocationInput
                                  placeholder="Search delivery location"
                                  pinColor="#a855f7"
                                  pinInLabel
                                  nigeriaOnly
                                  embedded
                                  error={showStopErrors ? locationError(
                                    s.deliveryAddress,
                                    s.deliveryLat,
                                    s.deliveryLng,
                                  ) : undefined}
                                  value={pickerValue(
                                    s.deliveryAddress,
                                    s.deliveryLat,
                                    s.deliveryLng,
                                  )}
                                  text={s.deliveryAddress}
                                  onTextChange={deliveryAddress => patchStop(
                                    s.id,
                                    {
                                      deliveryAddress, deliveryLat: 0, deliveryLng: 0,
                                    },
                                  )}
                                  onLocationSelect={v => patchStop(
                                    s.id,
                                    {
                                      deliveryAddress: v.address, deliveryLat: v.lat, deliveryLng: v.lng,
                                    },
                                  )}
                                />
                              </div>
                            )}
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => addStop("pickup-delivery")}
                    className="text-primary"
                  >
                    <Plus className="h-4 w-4 mr-1" />
                    {" "}
                    Add pickup &amp; delivery stop
                  </Button>
                </div>

                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <p className="text-sm font-medium flex items-center gap-2">
                      <Route className="h-4 w-4 text-primary" />
                      {routePoints.length === 0
                        ? "Map preview"
                        : routePoints.length === 1
                          ? "Pickup pin, drag to fine-tune"
                          : "Route preview"}
                    </p>
                    <div className="flex items-center gap-1.5 flex-wrap justify-end">
                      {routeEstimate && (
                        <div className="flex items-center gap-1.5 text-xs bg-muted/40 border border-border/60 rounded-md px-2 py-1">
                          <span className="flex items-center gap-1">
                            <Navigation className="h-3 w-3 text-primary" />
                            <span className="font-medium">
                              {routeEstimate.km.toFixed(1)}
                              {" "}
                              km
                            </span>
                          </span>
                          <span className="text-border">·</span>
                          <span className="flex items-center gap-1">
                            <Clock className="h-3 w-3 text-primary" />
                            <span className="font-medium">{formatHumanDuration(routeEstimate.minutes * 60)}</span>
                          </span>
                          <span className="text-border">·</span>
                          <span className="text-muted-foreground">
                            ETA
                            {" "}
                            <span className="font-medium text-foreground">{etaText(routeEstimate.eta)}</span>
                          </span>
                          {routeEstimate.straightLine && (
                            <span className="text-muted-foreground">(straight-line estimate)</span>
                          )}
                        </div>
                      )}
                      {routePoints.length >= 2 && (
                        <Badge
                          variant="outline"
                          className="text-xs rounded-full px-2.5"
                        >
                          {routePoints.length}
                          {" "}
                          stops
                        </Badge>
                      )}
                    </div>
                  </div>

                  {routePoints.length === 0
                    ? (
                        <div className="h-[240px] w-full rounded-md border border-dashed border-border bg-muted/30 flex flex-col items-center justify-center text-center px-6">
                          <MapPin className="h-6 w-6 text-muted-foreground mb-2" />
                          <p className="text-sm font-medium">Map is idle</p>
                          <p className="text-xs text-muted-foreground mt-1">
                            Enter a pickup address above, the first pin will drop here.
                          </p>
                        </div>
                      )
                    : (
                        <div className="relative h-[280px] overflow-hidden rounded-md border border-border">
                          <RoutePreviewMap
                            className="h-full w-full"
                            center={mapWaypoints[0]}
                            zoom={12}
                            markers={mapMarkers}
                            fitMarkers
                            routes={roadRoutes.routes}
                            selectedRouteIndex={roadRoutes.selectedIndex}
                            onSelectRoute={roadRoutes.setSelectedIndex}
                            routeLoading={roadRoutes.loading}
                            routeError={roadRoutes.error}
                            onOptimize={canOptimize ? optimizeStopOrder : undefined}
                            isOptimizing={routeMatrix.isPending}
                            routeColor="#facc15"
                          />
                        </div>
                      )}
                </div>
              </div>
            )}

            {/* STEP 2 — DETAILS */}
            {step === 2 && (
              <div className="space-y-5">
                <div>
                  <h3 className="font-semibold text-base flex items-center gap-2">
                    <ClipboardList className="h-4 w-4 text-primary" />
                    Step 2 · Job details
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Add optional contact details for each stop, then cargo, vehicle preference, vehicle preference and any special handling requirements. The route map is available on the Review step.
                  </p>
                </div>

                <div className="p-4 rounded-md bg-muted/30 border border-border/50 space-y-3">
                  <div>
                    <h4 className="font-medium text-sm flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-primary" />
                      {" "}
                      Location Details
                    </h4>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Enter contact person, phone, dates, and time windows for each stop on the route. Please skip any if you don&apos;t have them.
                    </p>
                  </div>
                  <LocationDetailsCard
                    title="Pickup Details"
                    address={values.pickupAddress}
                    idPrefix="pickup"
                    value={pickupDetails}
                    onChange={setPickupDetails}
                    instructionsLabel="Pickup instructions"
                    dateLabel="Pickup date"
                  />
                  {stops.map((s, i) => (
                    s.kind === "simple"
                      ? (
                          // Quick stops only come from jobs saved before stops became pickup and delivery pairs.
                          <LocationDetailsCard
                            key={s.id}
                            title={`Intermediate Stop ${i + 1} – Details`}
                            address={s.address}
                            idPrefix={`stop-${s.id}`}
                            value={s.details}
                            onChange={d => patchStop(
                              s.id,
                              { details: d },
                            )}
                          />
                        )
                      : (
                          <div
                            key={s.id}
                            className="space-y-2"
                          >
                            <LocationDetailsCard
                              title={`Intermediate Stop ${i + 1} – Pickup Details`}
                              address={s.pickupAddress}
                              idPrefix={`stopp-${s.id}`}
                              value={s.pickupDetails}
                              onChange={d => patchStop(
                                s.id,
                                { pickupDetails: d },
                              )}
                              instructionsLabel="Pickup instructions"
                              dateLabel="Pickup date"
                            />
                            <LocationDetailsCard
                              title={`Intermediate Stop ${i + 1} – Delivery Details`}
                              address={s.deliveryAddress}
                              idPrefix={`stopd-${s.id}`}
                              value={s.deliveryDetails}
                              onChange={d => patchStop(
                                s.id,
                                { deliveryDetails: d },
                              )}
                              instructionsLabel="Delivery instructions"
                              dateLabel="Delivery date"
                            />
                          </div>
                        )
                  ))}
                  <LocationDetailsCard
                    title="Delivery Details"
                    address={values.deliveryAddress}
                    idPrefix="delivery"
                    value={deliveryDetails}
                    onChange={setDeliveryDetails}
                    instructionsLabel="Delivery instructions"
                    dateLabel="Delivery date"
                  />
                </div>

                <div className="p-4 rounded-md bg-muted/30 border border-border/50 space-y-3">
                  <h4 className="font-medium text-sm flex items-center gap-2">
                    <ClipboardList className="h-4 w-4 text-primary" />
                    {" "}
                    Job Priority
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="priority"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Priority</FormLabel>
                          <Select
                            onValueChange={field.onChange}
                            value={field.value}
                          >
                            <FormControl>
                              <SelectTrigger><SelectValue placeholder="Select priority" /></SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="low">Low</SelectItem>
                              <SelectItem value="normal">Normal</SelectItem>
                              <SelectItem value="high">High</SelectItem>
                              <SelectItem value="urgent">Urgent</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="amount"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Amount (₦)</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              min="0"
                              step="1"
                              placeholder="What the job is billed at"
                              {...field}
                              value={field.value || ""}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>

                <div className="p-4 rounded-md bg-muted/30 border border-border/50 space-y-3">
                  <h4 className="font-medium text-sm flex items-center gap-2">
                    <Package className="h-4 w-4 text-primary" />
                    {" "}
                    Cargo Information
                  </h4>
                  <FormField
                    control={form.control}
                    name="cargoCategory"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Cargo Category</FormLabel>
                        <Select
                          onValueChange={field.onChange}
                          value={field.value || ""}
                        >
                          <FormControl>
                            <SelectTrigger><SelectValue placeholder="Select a category" /></SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {CARGO_CATEGORIES.map(c => (
                              <SelectItem
                                key={c}
                                value={c}
                              >
                                {c}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  {values.cargoCategory === "Other" && (
                    <div>
                      <label
                        htmlFor="cargo-cat-other"
                        className="text-xs text-muted-foreground"
                      >
                        Specify other category
                      </label>
                      <Input
                        id="cargo-cat-other"
                        value={values.cargoCategoryOther ?? ""}
                        onChange={e => form.setValue(
                          "cargoCategoryOther",
                          e.target.value,
                        )}
                        placeholder="e.g. Livestock, Art…"
                      />
                    </div>
                  )}
                  <FormField
                    control={form.control}
                    name="cargoDescription"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Description (optional)</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Additional notes about the cargo…"
                            rows={2}
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="pt-1">
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground mb-2">
                      Cargo Measurements
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
                      {!isPackageUnit(values.cargoUnit) && (
                        <FormField
                          control={form.control}
                          name="packagesCount"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Packages</FormLabel>
                              <FormControl>
                                <Input
                                  type="number"
                                  step="1"
                                  {...field}
                                  value={field.value ?? 0}
                                />
                              </FormControl>
                            </FormItem>
                          )}
                        />
                      )}
                      <FormField
                        control={form.control}
                        name="cargoWeight"
                        render={({ field }) => (
                          <FormItem className="md:col-span-2">
                            <FormLabel>{quantityLabel(values.cargoUnit)}</FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                step="0.1"
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="cargoUnit"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Unit</FormLabel>
                            <Select
                              onValueChange={field.onChange}
                              value={field.value}
                            >
                              <FormControl>
                                <SelectTrigger><SelectValue /></SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                {CARGO_UNITS.map(u => (
                                  <SelectItem
                                    key={u}
                                    value={u}
                                  >
                                    {u}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="cargoValue"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Declared Value (₦)</FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                min="0"
                                step="1"
                                {...field}
                                value={field.value ?? ""}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                    <div className="flex items-center gap-2 mt-3">
                      <Switch
                        id="dims-toggle"
                        checked={dimensionsOn}
                        onCheckedChange={setDimensionsOn}
                      />
                      <label
                        htmlFor="dims-toggle"
                        className="text-xs text-muted-foreground cursor-pointer"
                      >
                        Add package dimensions (L × W × H)
                      </label>
                    </div>
                    {dimensionsOn && (
                      <div className="grid grid-cols-3 gap-3 mt-2">
                        {DIMENSION_FIELDS.map(([
                          key,
                          placeholder,
                        ]) => (
                          <Input
                            key={key}
                            placeholder={placeholder}
                            type="number"
                            value={dimensions[key] ?? ""}
                            onChange={e => setDimensions(d => ({
                              ...d,
                              [key]: e.target.value === "" ? undefined : Number(e.target.value),
                            }))}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="p-4 rounded-md bg-muted/30 border border-border/50 space-y-3">
                  <h4 className="font-medium text-sm flex items-center gap-2">
                    <Truck className="h-4 w-4 text-primary" />
                    {" "}
                    Vehicle Requirements
                  </h4>
                  <FormField
                    control={form.control}
                    name="vehicleType"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Preferred vehicle type</FormLabel>
                        <Select
                          onValueChange={field.onChange}
                          value={field.value}
                        >
                          <FormControl>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {VEHICLE_TYPES.map(v => (
                              <SelectItem
                                key={v}
                                value={v}
                              >
                                {v}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormItem>
                    )}
                  />
                </div>

                <OptionalChecklist
                  id="sh"
                  icon={ShieldAlert}
                  title="Special Handling (optional)"
                  description="Flag any special handling this cargo requires so drivers and dispatchers are prepared."
                  on={specialHandlingOn}
                  onToggle={setSpecialHandlingOn}
                  options={SPECIAL_HANDLING}
                  chosen={specialHandling}
                  onPick={v => toggleMulti(
                    specialHandling,
                    setSpecialHandling,
                    v,
                  )}
                  otherLabel="Specify other special handling"
                  otherPlaceholder="Describe the special handling requirement"
                  other={specialHandlingOther}
                  onOther={setSpecialHandlingOther}
                />

                <OptionalChecklist
                  id="eq"
                  icon={Wrench}
                  title="Required Equipment (optional)"
                  description="List any equipment the driver or vehicle must have to complete this job."
                  on={equipmentOn}
                  onToggle={setEquipmentOn}
                  options={EQUIPMENT_OPTIONS}
                  chosen={equipment}
                  onPick={v => toggleMulti(
                    equipment,
                    setEquipment,
                    v,
                  )}
                  otherLabel="Specify other equipment"
                  otherPlaceholder="Describe the required equipment"
                  other={equipmentOther}
                  onOther={setEquipmentOther}
                />

                <div className="p-4 rounded-md bg-muted/30 border border-border/50 space-y-3">
                  <h4 className="font-medium text-sm flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-primary" />
                    {" "}
                    Deadline
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <FormField
                      control={form.control}
                      name="startDate"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="flex items-center gap-1.5">
                            <Clock className="h-3 w-3" />
                            {" "}
                            Start Date
                          </FormLabel>
                          <FormControl>
                            <Input
                              type="datetime-local"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="deadline"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="flex items-center gap-1.5">
                            <Calendar className="h-3 w-3" />
                            {" "}
                            Deadline
                          </FormLabel>
                          <FormControl>
                            <Input
                              type="datetime-local"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>

                <div className="p-4 rounded-md bg-muted/30 border border-border/50 space-y-3">
                  <h4 className="font-medium text-sm flex items-center gap-2">
                    <Paperclip className="h-4 w-4 text-primary" />
                    {" "}
                    Attachments (optional)
                  </h4>
                  <p className="text-xs text-muted-foreground">
                    Delivery notes, invoices, purchase orders, images, or any supporting documents.
                  </p>
                  <Input
                    type="file"
                    multiple
                    onChange={handleFileAdd}
                  />
                  {attachments.length > 0 && (
                    <ul className="space-y-1 text-xs">
                      {attachments.map((f, i) => (
                        <li
                          key={`${f.name}-${f.size}-${f.lastModified}`}
                          className="flex items-center justify-between rounded bg-background/60 border border-border/50 px-2 py-1"
                        >
                          <span className="truncate">{f.name}</span>
                          <div className="flex items-center gap-2">
                            <span className="text-muted-foreground">
                              {(f.size / 1024).toFixed(1)}
                              {" "}
                              KB
                            </span>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6"
                              onClick={() => setAttachments(prev => prev.filter((_, j) => j !== i))}
                            >
                              <X className="h-3 w-3" />
                            </Button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}

            {/* STEP 3 — REVIEW */}
            {step === 3 && (
              <div className="space-y-4">
                <div>
                  <h3 className="font-semibold text-base flex items-center gap-2">
                    <Check className="h-4 w-4 text-primary" />
                    {" "}
                    Step 3 · Review &amp; create
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Full summary of the job. Go back to adjust anything.
                  </p>
                </div>

                <div className="p-4 rounded-md bg-muted/30 border border-border/50 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-medium text-sm flex items-center gap-2">
                      <Route className="h-4 w-4 text-primary" />
                      {" "}
                      Route
                    </h4>
                    <div className="flex items-center gap-2 flex-wrap justify-end">
                      {routeEstimate && (
                        <div className="flex items-center gap-1.5 text-xs bg-background/60 border border-border/60 rounded-md px-2 py-1">
                          <Navigation className="h-3 w-3 text-primary" />
                          <span className="font-medium">
                            {routeEstimate.km.toFixed(1)}
                            {" "}
                            km
                          </span>
                          <span className="text-border">·</span>
                          <Clock className="h-3 w-3 text-primary" />
                          <span className="font-medium">{formatHumanDuration(routeEstimate.minutes * 60)}</span>
                          <span className="text-border">·</span>
                          <span className="text-muted-foreground">
                            ETA
                            {" "}
                            {etaText(routeEstimate.eta)}
                          </span>
                          {routeEstimate.straightLine && (
                            <span className="text-muted-foreground">(straight-line estimate)</span>
                          )}
                        </div>
                      )}
                      <Badge
                        variant="outline"
                        className="text-xs rounded-full px-2.5"
                      >
                        {routePoints.length}
                        {" "}
                        stops
                      </Badge>
                    </div>
                  </div>
                  {routePoints.length > 0 && (
                    <div className="h-[240px] overflow-hidden rounded-md border border-border">
                      <RoutePreviewMap
                        className="h-full w-full"
                        center={mapWaypoints[0]}
                        zoom={11}
                        markers={mapMarkers}
                        fitMarkers
                        routes={roadRoutes.routes}
                        selectedRouteIndex={roadRoutes.selectedIndex}
                        routeLoading={roadRoutes.loading}
                        routeColor="#facc15"
                      />
                    </div>
                  )}
                  <RouteList points={routePoints} />
                </div>

                {reviewDetails.length > 0 && (
                  <div className="p-4 rounded-md bg-muted/30 border border-border/50 space-y-3">
                    <h4 className="font-medium text-sm flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-primary" />
                      {" "}
                      Location Details
                    </h4>
                    <div className="space-y-2">
                      {reviewDetails.map(row => (
                        <ReviewDetailsBlock
                          key={row.label}
                          {...row}
                        />
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <SummaryCard
                    label="Reference"
                    value={values.reference}
                    mono
                  />
                  <SummaryCard
                    label="Priority"
                    value={values.priority?.toUpperCase()}
                  />
                  <SummaryCard
                    label="Cargo category"
                    value={values.cargoCategory === "Other"
                      ? values.cargoCategoryOther ? `Other · ${values.cargoCategoryOther}` : "Other"
                      : values.cargoCategory}
                  />
                  <SummaryCard
                    label={quantityLabel(values.cargoUnit).replace(
                      "Total ",
                      "",
                    )}
                    value={`${values.cargoWeight} ${values.cargoUnit || "kg"}`}
                  />
                  <SummaryCard
                    label="Amount"
                    value={values.amount ? formatCurrency(Number(values.amount)) : undefined}
                  />
                  <SummaryCard
                    label="Declared value"
                    value={values.cargoValue ? formatCurrency(Number(values.cargoValue)) : undefined}
                  />
                  {!isPackageUnit(values.cargoUnit) && (
                    <SummaryCard
                      label="Packages"
                      value={values.packagesCount ? String(values.packagesCount) : undefined}
                    />
                  )}
                  <SummaryCard
                    label="Vehicle type"
                    value={values.vehicleType}
                  />
                  <SummaryCard
                    label="Start date"
                    value={values.startDate ? formatWithPattern(
                      values.startDate,
                      "PPp",
                    ) : undefined}
                  />
                  <SummaryCard
                    label="Deadline"
                    value={values.deadline ? formatWithPattern(
                      values.deadline,
                      "PPp",
                    ) : undefined}
                  />
                </div>

                {values.cargoDescription && (
                  <div className="p-3 rounded-md bg-muted/30 border border-border/50">
                    <p className="text-xs uppercase text-muted-foreground tracking-wide mb-1">Description</p>
                    <p className="text-sm">{values.cargoDescription}</p>
                  </div>
                )}

                {dimensionsOn && (dimensions.length || dimensions.width || dimensions.height) && (
                  <div className="p-3 rounded-md bg-muted/30 border border-border/50">
                    <p className="text-xs uppercase text-muted-foreground tracking-wide mb-1">Dimensions (L × W × H, cm)</p>
                    <p className="text-sm">
                      {dimensions.length || "-"}
                      {" × "}
                      {dimensions.width || "-"}
                      {" × "}
                      {dimensions.height || "-"}
                    </p>
                  </div>
                )}

                {specialHandlingOn && specialHandling.length > 0 && (
                  <div className="p-3 rounded-md bg-muted/30 border border-border/50">
                    <p className="text-xs uppercase text-muted-foreground tracking-wide mb-2">Special handling</p>
                    <div className="flex flex-wrap gap-1.5">
                      {specialHandling.map(h => (
                        <Badge
                          key={h}
                          variant="outline"
                          className="rounded-full px-2.5"
                        >
                          {h === "Other" && specialHandlingOther ? `Other · ${specialHandlingOther}` : h}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {equipmentOn && equipment.length > 0 && (
                  <div className="p-3 rounded-md bg-muted/30 border border-border/50">
                    <p className="text-xs uppercase text-muted-foreground tracking-wide mb-2">Required equipment</p>
                    <div className="flex flex-wrap gap-1.5">
                      {equipment.map(e => (
                        <Badge
                          key={e}
                          variant="outline"
                          className="rounded-full px-2.5"
                        >
                          {e === "Other" && equipmentOther ? `Other · ${equipmentOther}` : e}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {attachments.length > 0 && (
                  <div className="p-3 rounded-md bg-muted/30 border border-border/50">
                    <p className="text-xs uppercase text-muted-foreground tracking-wide mb-2">Attachments</p>
                    <ul className="space-y-1 text-sm">
                      {attachments.map(f => (
                        <li
                          key={`${f.name}-${f.size}-${f.lastModified}`}
                          className="flex items-center gap-2"
                        >
                          <Paperclip className="h-3 w-3 text-muted-foreground" />
                          <span className="truncate">{f.name}</span>
                          <span className="text-xs text-muted-foreground">
                            (
                            {(f.size / 1024).toFixed(1)}
                            {" "}
                            KB)
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            <Separator />
            <div className="flex items-center justify-between gap-3">
              <Button
                type="button"
                variant="ghost"
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <div className="flex items-center gap-2">
                {step > 1 && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleBack}
                  >
                    <ArrowLeft className="h-4 w-4 mr-1" />
                    Back
                  </Button>
                )}
                {step < 3 && (
                  <Button
                    type="button"
                    onClick={handleNext}
                    variant="gradient"
                  >
                    Next
                    <ArrowRight className="h-4 w-4 ml-1" />
                  </Button>
                )}
                {step === 3 && (
                  <Button
                    type="submit"
                    variant="gradient"
                    loading={isSubmitting}
                  >
                    <Check className="h-4 w-4 mr-1" />
                    {isEditing ? "Update Job" : "Create Job"}
                  </Button>
                )}
              </div>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

/** One stop's optional contact panel (the design's `s7`). */
function LocationDetailsCard({
  title, address, idPrefix, value, onChange, instructionsLabel = "Instructions", dateLabel = "Date",
}: {
  title: string;
  address?: string;
  idPrefix: string;
  value: LocationDetails;
  onChange: (d: LocationDetails) => void;
  instructionsLabel?: string;
  dateLabel?: string;
}) {
  const set = (patch: Partial<LocationDetails>) => onChange({
    ...value, ...patch,
  });
  const hasAddress = Boolean(address?.trim());
  const fields: Array<[DetailKey, string, string, React.InputHTMLAttributes<HTMLInputElement>]> = [
    [
      "contactName",
      "contact",
      "Contact person",
      { placeholder: "Full name" },
    ],
    [
      "companyName",
      "company",
      "Company (optional)",
      { placeholder: "Company name" },
    ],
    [
      "contactPhone",
      "phone",
      "Phone number",
      { placeholder: "+234…" },
    ],
    [
      "date",
      "date",
      dateLabel,
      { type: "date" },
    ],
    [
      "timeFrom",
      "tfrom",
      "Time window from",
      { type: "time" },
    ],
    [
      "timeTo",
      "tto",
      "Time window to",
      { type: "time" },
    ],
  ];
  return (
    <div className="rounded-md bg-background/60 border border-border/60">
      <div className="flex items-start gap-2 px-3 py-2 border-b border-border/50">
        <MapPin className="h-4 w-4 text-primary mt-0.5 shrink-0" />
        <div className="flex-1 min-w-0">
          <span className="text-sm font-medium">{title}</span>
          <p className={cn(
            "text-xs mt-0.5 truncate",
            hasAddress ? "text-muted-foreground" : "text-muted-foreground/60 italic",
          )}
          >
            {hasAddress ? address : "No address set, go back to Step 1"}
          </p>
        </div>
        <label
          htmlFor={`${idPrefix}-toggle`}
          className="flex items-center gap-1.5 text-xs text-muted-foreground cursor-pointer shrink-0 mt-0.5"
        >
          <span>Include Details</span>
          <Checkbox
            id={`${idPrefix}-toggle`}
            checked={value.include}
            onCheckedChange={c => set({ include: !!c })}
          />
        </label>
      </div>
      <fieldset
        disabled={!value.include}
        aria-disabled={!value.include}
        className={cn(
          "px-3 pb-3 pt-3 space-y-2 transition-opacity",
          !value.include && "opacity-50 pointer-events-none select-none",
        )}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {fields.map(([
            key,
            id,
            label,
            props,
          ]) => (
            <div key={key}>
              <label
                htmlFor={`${idPrefix}-${id}`}
                className="text-xs text-muted-foreground"
              >
                {label}
              </label>
              <Input
                id={`${idPrefix}-${id}`}
                value={value[key] ?? ""}
                onChange={e => set({ [key]: e.target.value })}
                {...props}
              />
            </div>
          ))}
        </div>
        <div>
          <label
            htmlFor={`${idPrefix}-instr`}
            className="text-xs text-muted-foreground"
          >
            {instructionsLabel}
          </label>
          <Textarea
            id={`${idPrefix}-instr`}
            rows={2}
            value={value.instructions ?? ""}
            onChange={e => set({ instructions: e.target.value })}
            placeholder="Access, gate code, appointment ref…"
          />
        </div>
      </fieldset>
    </div>
  );
}

/** A switchable checklist panel: Special Handling and Required Equipment in the design. */
function OptionalChecklist({
  id, icon: Icon, title, description, on, onToggle, options, chosen, onPick, otherLabel, otherPlaceholder, other, onOther,
}: {
  id: string;
  icon: LucideIcon;
  title: string;
  description: string;
  on: boolean;
  onToggle: (on: boolean) => void;
  options: readonly string[];
  chosen: string[];
  onPick: (value: string) => void;
  otherLabel: string;
  otherPlaceholder: string;
  other: string;
  onOther: (value: string) => void;
}) {
  return (
    <div className="p-4 rounded-md bg-muted/30 border border-border/50 space-y-3">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <h4 className="font-medium text-sm flex items-center gap-2">
            <Icon className="h-4 w-4 text-primary" />
            {" "}
            {title}
          </h4>
          <p className="text-xs text-muted-foreground">{description}</p>
        </div>
        <Switch
          id={`${id}-toggle`}
          checked={on}
          onCheckedChange={onToggle}
        />
      </div>
      {on && (
        <div className="space-y-2">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
            {options.map(option => (
              <label
                key={option}
                className="flex items-center gap-2 text-sm cursor-pointer"
              >
                <Checkbox
                  checked={chosen.includes(option)}
                  onCheckedChange={() => onPick(option)}
                />
                {option}
              </label>
            ))}
          </div>
          {chosen.includes("Other") && (
            <div>
              <label
                htmlFor={`${id}-other`}
                className="text-xs text-muted-foreground"
              >
                {otherLabel}
              </label>
              <Input
                id={`${id}-other`}
                value={other}
                onChange={e => onOther(e.target.value)}
                placeholder={otherPlaceholder}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** A stop's typed contact details on the Review step (the design's `Hks`). */
function ReviewDetailsBlock({
  label, address, details,
}: {
  label: string; address?: string; details: LocationDetails;
}) {
  const item = (name: string, value?: string) => value
    ? (
        <div>
          <span className="text-muted-foreground">
            {name}
            :
          </span>
          {" "}
          {value}
        </div>
      )
    : null;
  return (
    <div className="p-3 rounded-md bg-muted/30 border border-border/50">
      <div className="flex items-center justify-between mb-1">
        <p className="text-xs uppercase tracking-wide text-primary font-semibold">{label}</p>
      </div>
      <p className="text-sm font-medium">{address || "-"}</p>
      <div className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
        {item(
          "Contact",
          details.contactName,
        )}
        {item(
          "Company",
          details.companyName,
        )}
        {item(
          "Phone",
          details.contactPhone,
        )}
        {item(
          "Date",
          details.date,
        )}
        {(details.timeFrom || details.timeTo) && item(
          "Window",
          `${details.timeFrom || "-"} – ${details.timeTo || "-"}`,
        )}
        {details.instructions && (
          <div className="sm:col-span-3">
            <span className="text-muted-foreground">Instructions:</span>
            {" "}
            {details.instructions}
          </div>
        )}
      </div>
    </div>
  );
}

const POINT_LEGEND: Record<JobRoutePoint["type"], {
  label: string; dot: string;
}> = {
  "pickup": {
    label: "Main pickup", dot: "bg-success",
  },
  "delivery": {
    label: "Main delivery", dot: "bg-destructive",
  },
  "stop": {
    label: "Quick stop", dot: "bg-warning",
  },
  "intermediate-pickup": {
    label: "Intermediate pickup", dot: "bg-[#3b82f6]",
  },
  "intermediate-delivery": {
    label: "Intermediate delivery", dot: "bg-[#a855f7]",
  },
};

/** The numbered stop list under the Review map (the design's `Vks`). */
function RouteList({ points }: { points: JobRoutePoint[] }) {
  if (points.length === 0)
    return <p className="text-xs text-muted-foreground italic">No route defined yet.</p>;
  return (
    <ol className="space-y-2 text-sm">
      {points.map((point, i) => {
        const legend = POINT_LEGEND[point.type];
        return (
          <li
            key={`${i}-${point.lat}-${point.lng}`}
            className="flex items-start gap-2"
          >
            <span className={cn(
              "h-5 w-5 mt-0.5 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0",
              legend.dot,
            )}
            >
              {i + 1}
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-[11px] uppercase text-muted-foreground tracking-wide">{legend.label}</p>
              <p className="font-medium truncate">{point.label || "Unset"}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function SummaryCard({
  label, value, mono,
}: {
  label: string;
  value?: string;
  mono?: boolean;
}) {
  return (
    <div className="p-3 rounded-md bg-muted/30 border border-border/50">
      <p className="text-xs uppercase text-muted-foreground tracking-wide">{label}</p>
      <p className={cn(
        "text-sm font-medium mt-0.5",
        mono && "font-mono",
      )}
      >
        {value?.trim() || "-"}
      </p>
    </div>
  );
}
