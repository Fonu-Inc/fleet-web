import type {
  DriverCommunicationPreference, DriverScoreBand, DriversQuery, DriverTripBand,
} from "@truckmoov/api/fleet";
import type { DriverFormData } from "@/components/drivers/DriverFormDialog";
import type { DriverRow } from "@/features/drivers/utils/driverRows";
import {
  keepPreviousData, useQuery, useQueryClient,
} from "@tanstack/react-query";
import {
  getAllDriversQueryOptions, getDriversQueryOptions, useCreateDriver, useDriverGroups, useDriversSummary, useReinstateDriver, useSuspendDriver, useUpdateDriver,
} from "@truckmoov/api/fleet";
import { useAuthStore } from "@truckmoov/api/lib/auth-store";
import { useSendNotifyMessage } from "@truckmoov/api/notification";
import { getInitials } from "@truckmoov/app-core/utils/general-utils";
import { formatWithPattern } from "@truckmoov/app-core/utils/time-utils";
import {
  AlertTriangle, Ban, Clock, Eye, Mail, MessageSquare,
  MoreHorizontal, Pencil, Plus, RotateCcw, Search, Send, SlidersHorizontal,
  Trash2, Upload, UserCheck, Users, UserX,
} from "lucide-react";
import {
  useMemo, useState,
} from "react";
import { toast } from "sonner";
import { DriverDetailsSheet } from "@/components/drivers/DriverDetailsSheet";
import { DriverFormDialog } from "@/components/drivers/DriverFormDialog";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/shadcn/alert-dialog";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { Checkbox } from "@/components/shadcn/checkbox";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/shadcn/dropdown-menu";
import { ExportButton } from "@/components/shadcn/export-button";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/shadcn/popover";
import { Progress } from "@/components/shadcn/progress";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/shadcn/select";
import { Skeleton } from "@/components/shadcn/skeleton";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/shadcn/table";
import { Textarea } from "@/components/shadcn/textarea";
import { DeleteDriverDialog } from "@/features/drivers/components/ui/DriverManageDialogs";
import {
  SCORE_BAND_OPTIONS, SCORE_BANDS, TRIP_BAND_OPTIONS,
} from "@/features/drivers/utils/driverPerformance";
import {
  DRIVER_STATUSES, driverScore, driverScoreBand, formatScore, toDriverFormValues, toDriverInput, toDriverRow, toLocalDriver,
} from "@/features/drivers/utils/driverRows";
import { BulkUploadDialog } from "@/features/fleet/components/ui/BulkUploadDialog";
import { FleetTablePager } from "@/features/fleet/components/ui/FleetTablePager";
import { useDebouncedValue } from "@/features/fleet/utils/fleetFinancials";
import { FLEET_PAGE_SIZE } from "@/features/fleet/utils/useClientPage";
import { PageHeader } from "@/shared/components/layout/PageHeader";
import { MessageCostNote } from "@/shared/components/ui/MessageCostNote";
import {
  canSendAt, sendLabel, useMessageCost,
} from "@/shared/lib/messageCost";

// Classes copied from the design app's rendered DOM (shadcn Card / Badge bases
// there differ from packages/reusables, so these are plain elements).
const TILE_CLASS = "rounded-2xl surface-sleek text-card-foreground";
const STATUS_BADGE_CLASS = "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 shadow-sm hover:bg-primary/90";
const BAND_BADGE_CLASS = "inline-flex items-center rounded-full border px-2.5 py-0.5 font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 text-[10px]";
const CONTACT_LINK_CLASS = "h-auto justify-start p-0 text-sm font-normal whitespace-nowrap";
const COLUMN_COUNT = 10;
const LOADING_ROWS = [
  "a",
  "b",
  "c",
  "d",
  "e",
];

const statusColors: Record<string, string> = {
  active: "bg-primary/20 text-primary border-primary/30",
  available: "bg-success/20 text-success border-success/30",
  offline: "bg-muted text-muted-foreground border-muted",
  suspended: "bg-destructive/20 text-destructive border-destructive/30",
};

export default function DriversPage() {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const driverGroupsQuery = useDriverGroups();
  const groupNameByDriver = useMemo(
    () => new Map((driverGroupsQuery.data?.data ?? []).flatMap(g => g.driverIds.map(id => [
      id,
      g.name,
    ] as const))),
    [driverGroupsQuery.data],
  );
  const driversSummaryQuery = useDriversSummary();
  const summary = driversSummaryQuery.data?.data ?? null;
  const createDriver = useCreateDriver();
  const updateDriver = useUpdateDriver();
  const suspendDriver = useSuspendDriver();
  const reinstateDriver = useReinstateDriver();
  const [
    driverPendingSuspend,
    setDriverPendingSuspend,
  ] = useState<DriverRow | null>(null);
  const [
    driverPendingDelete,
    setDriverPendingDelete,
  ] = useState<DriverRow | null>(null);
  // PATCH /fleet/drivers/:id is open to these roles; DELETE to the enterprise admin only.
  const mayEdit = user?.role === "ENTERPRISE_ADMIN" || user?.role === "OWNER_OPERATOR";
  const mayDelete = user?.role === "ENTERPRISE_ADMIN";
  const sendMessage = useSendNotifyMessage();

  const [
    searchQuery,
    setSearchQuery,
  ] = useState("");
  const [
    statusFilter,
    setStatusFilter,
  ] = useState("all");
  const [
    ratingFilter,
    setRatingFilter,
  ] = useState("all");
  const [
    tripsFilter,
    setTripsFilter,
  ] = useState("all");
  const [
    commFilter,
    setCommFilter,
  ] = useState("all");
  const [
    isFormOpen,
    setIsFormOpen,
  ] = useState(false);
  const [
    isBulkUploadOpen,
    setIsBulkUploadOpen,
  ] = useState(false);
  const [
    isDetailsOpen,
    setIsDetailsOpen,
  ] = useState(false);
  const [
    isMessageOpen,
    setIsMessageOpen,
  ] = useState(false);
  const smsCost = useMessageCost(
    "sms",
    isMessageOpen ? 1 : 0,
  );
  const [
    confirmingSms,
    setConfirmingSms,
  ] = useState(false);
  const [
    messageContent,
    setMessageContent,
  ] = useState("");
  const [
    selectedDriver,
    setSelectedDriver,
  ] = useState<DriverRow | null>(null);

  const debouncedSearch = useDebouncedValue(
    searchQuery.trim(),
    300,
  );
  const filterParams = useMemo<NonNullable<DriversQuery["params"]>>(
    () => ({
      query: debouncedSearch || undefined,
      status: statusFilter === "all" ? undefined : statusFilter as NonNullable<DriversQuery["params"]>["status"],
      scoreBand: ratingFilter === "all" ? undefined : ratingFilter as DriverScoreBand,
      tripBand: tripsFilter === "all" ? undefined : tripsFilter as DriverTripBand,
      preferredChannel: commFilter === "all" ? undefined : commFilter as DriverCommunicationPreference,
    }),
    [
      commFilter,
      debouncedSearch,
      ratingFilter,
      statusFilter,
      tripsFilter,
    ],
  );
  const [
    page,
    setPage,
  ] = useState(1);
  const [
    pageFilters,
    setPageFilters,
  ] = useState(filterParams);
  if (pageFilters !== filterParams) {
    setPageFilters(filterParams);
    setPage(1);
  }
  const driversQuery = useQuery({
    ...getDriversQueryOptions({
      params: {
        ...filterParams, page: pageFilters === filterParams ? page : 1, limit: FLEET_PAGE_SIZE,
      },
    }),
    placeholderData: keepPreviousData,
  });
  const totalDrivers = driversQuery.data?.meta?.total ?? driversQuery.data?.data.length ?? 0;

  const drivers = useMemo(
    () => (driversQuery.data?.data ?? []).map(toDriverRow),
    [driversQuery.data?.data],
  );

  const openAdd = () => {
    setSelectedDriver(null);
    setIsFormOpen(true);
  };

  const handleFormSubmit = async (data: DriverFormData) => {
    try {
      if (selectedDriver) {
        await updateDriver.mutateAsync({
          id: selectedDriver.id,
          data: toDriverInput(data),
        });
        toast.success("Driver updated");
      }
      else {
        await createDriver.mutateAsync({ data: toDriverInput(data) });
        toast.success("Driver added");
      }
      setSelectedDriver(null);
      return true;
    }
    catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save driver");
      return false;
    }
  };

  const handleSuspend = (driver: DriverRow) => {
    suspendDriver.mutate(
      { id: driver.id },
      {
        onSuccess: () => {
          toast.success(`${driver.name} suspended`);
          setDriverPendingSuspend(null);
        },
        onError: error => toast.error(error.message),
      },
    );
  };

  const handleReinstate = (driver: DriverRow) => {
    reinstateDriver.mutate(
      { id: driver.id },
      {
        onSuccess: () => toast.success(`${driver.name} reinstated`),
        onError: error => toast.error(error.message),
      },
    );
  };

  const openSms = (driver: DriverRow) => {
    setSelectedDriver(driver);
    setMessageContent("");
    setConfirmingSms(false);
    setIsMessageOpen(true);
  };

  const handleSendSms = async () => {
    if (!selectedDriver || !user?.tenantId || !messageContent.trim() || !canSendAt(smsCost.data))
      return;
    if (!confirmingSms) {
      setConfirmingSms(true);
      return;
    }
    try {
      await sendMessage.mutateAsync({
        data: {
          tenant_id: user.tenantId,
          channel: "sms",
          recipient: selectedDriver.phone,
          content: messageContent.trim(),
        },
      });
      toast.success(`SMS sent to ${selectedDriver.name}`);
      setConfirmingSms(false);
      void smsCost.refetch();
      setIsMessageOpen(false);
      setMessageContent("");
    }
    catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to send SMS");
    }
  };

  const openWhatsApp = (driver: DriverRow) => {
    const phone = driver.phone.replace(
      /\D/g,
      "",
    );
    const message = encodeURIComponent(`Hello ${driver.name}, this is a message from Fleet Management.`);
    window.open(
      `https://wa.me/${phone}?text=${message}`,
      "_blank",
      "noopener,noreferrer",
    );
  };

  const activeFilterCount = [
    ratingFilter !== "all",
    tripsFilter !== "all",
    commFilter !== "all",
  ].filter(Boolean).length;

  const hasActiveFilters = Boolean(searchQuery.trim())
    || statusFilter !== "all"
    || activeFilterCount > 0;

  const selectedLocalDriver = selectedDriver ? toLocalDriver(selectedDriver) : null;

  const kpiTiles = [
    {
      label: "All Drivers",
      value: summary?.total,
      caption: summary ? `${summary.onJob} on a job now` : undefined,
      icon: Users,
      chip: "bg-primary/10",
      iconClass: "text-primary",
      valueClass: "",
    },
    {
      label: "Active",
      value: summary?.active,
      icon: UserCheck,
      chip: "bg-success/10",
      iconClass: "text-success",
      valueClass: " text-success",
    },
    {
      label: "Available",
      value: summary?.available,
      icon: Clock,
      chip: "bg-warning/10",
      iconClass: "text-warning",
      valueClass: " text-warning",
    },
    {
      label: "Offline",
      value: summary?.offline,
      icon: UserX,
      chip: "bg-muted",
      iconClass: "text-muted-foreground",
      valueClass: " text-muted-foreground",
    },
    {
      label: "Suspended",
      value: summary?.suspended,
      icon: Ban,
      chip: "bg-destructive/10",
      iconClass: "text-destructive",
      valueClass: " text-destructive",
    },
  ];

  // Memoised: the form resets whenever this object changes identity.
  const formDriver = useMemo(
    () => (selectedDriver ? toDriverFormValues(selectedDriver) : null),
    [selectedDriver],
  );

  const renderRow = (driver: DriverRow) => {
    const licenseWarning = driver.licenseState === "expiring" || driver.licenseState === "expired";
    const score = driverScore(driver);
    const band = SCORE_BANDS[driverScoreBand(driver)];
    return (
      <TableRow
        key={driver.id}
        className="hover:bg-muted/50 border-border/50"
      >
        <TableCell>
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center text-sm font-medium text-primary-foreground">
              {getInitials(driver.name)}
            </div>
            <div>
              <p className="font-medium">{driver.name || "-"}</p>
            </div>
          </div>
        </TableCell>
        <TableCell>
          {driver.phone
            ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="link"
                      className={CONTACT_LINK_CLASS}
                      aria-label={`phone number: ${driver.phone}`}
                    >
                      {driver.phone}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start">
                    <DropdownMenuItem onClick={() => openSms(driver)}>
                      <MessageSquare className="mr-2 h-4 w-4" />
                      Send SMS
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => openWhatsApp(driver)}>
                      <WhatsAppIcon className="mr-2 h-4 w-4" />
                      WhatsApp
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )
            : <span className="text-sm text-muted-foreground">-</span>}
        </TableCell>
        <TableCell>
          {driver.email
            ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="link"
                      className={CONTACT_LINK_CLASS}
                      aria-label={`email address: ${driver.email}`}
                    >
                      {driver.email}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start">
                    <DropdownMenuItem asChild>
                      <a href={`mailto:${driver.email}`}>
                        <Mail className="mr-2 h-4 w-4" />
                        Send Email
                      </a>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )
            : <span className="text-sm text-muted-foreground">-</span>}
        </TableCell>
        <TableCell>
          <div className="text-sm">
            <p className="font-mono">{driver.licenseNumber || "-"}</p>
            <p className={licenseWarning ? "text-xs text-warning" : "text-xs text-muted-foreground"}>
              {licenseWarning && <AlertTriangle className="h-3 w-3 inline mr-1" />}
              {`Exp: ${formatWithPattern(
                driver.licenseExpiryDate,
                "MMM dd, yyyy",
              )}`}
            </p>
          </div>
        </TableCell>
        <TableCell>
          <div className="flex items-center gap-1.5">
            {driver.status
              ? (
                  <div className={`${STATUS_BADGE_CLASS} ${statusColors[driver.status]}`}>
                    {driver.status.replace(
                      "_",
                      " ",
                    )}
                  </div>
                )
              : <span className="text-sm text-muted-foreground">-</span>}
            {driver.onJob && (
              <div className={`${STATUS_BADGE_CLASS} bg-primary/10 text-primary border-primary/30`}>
                on job
              </div>
            )}
          </div>
        </TableCell>
        <TableCell>
          {score === null
            ? <span className="text-sm text-muted-foreground">Unscored</span>
            : (
                <div className="min-w-[120px] space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold">{`${Math.round(score)}%`}</span>
                    <div className={`${BAND_BADGE_CLASS} ${band.className}`}>
                      {band.label}
                    </div>
                  </div>
                  <Progress
                    value={score}
                    className="h-1.5"
                  />
                </div>
              )}
        </TableCell>
        <TableCell>{driver.completedTrips ?? "-"}</TableCell>
        <TableCell>
          <span className="text-sm text-foreground">{groupNameByDriver.get(driver.id) ?? "-"}</span>
        </TableCell>
        <TableCell>
          <span className="text-sm text-muted-foreground">
            {formatWithPattern(
              driver.createdAt,
              "MMM dd, yyyy HH:mm",
            )}
          </span>
        </TableCell>
        <TableCell>
          <div className="flex items-center gap-1 justify-end">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  aria-label="More"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => {
                  setSelectedDriver(driver);
                  setIsDetailsOpen(true);
                }}
                >
                  <Eye className="mr-2 h-4 w-4" />
                  View Details
                </DropdownMenuItem>
                {mayEdit && (
                  <DropdownMenuItem onClick={() => {
                    setSelectedDriver(driver);
                    setIsFormOpen(true);
                  }}
                  >
                    <Pencil className="mr-2 h-4 w-4" />
                    Edit Driver
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                {driver.status === "suspended"
                  ? (
                      <DropdownMenuItem onClick={() => handleReinstate(driver)}>
                        <RotateCcw className="mr-2 h-4 w-4" />
                        Reinstate Driver
                      </DropdownMenuItem>
                    )
                  : (
                      <DropdownMenuItem
                        className="text-destructive"
                        onClick={() => setDriverPendingSuspend(driver)}
                      >
                        <Ban className="mr-2 h-4 w-4" />
                        Suspend Driver
                      </DropdownMenuItem>
                    )}
                {mayDelete && (
                  <DropdownMenuItem
                    className="text-destructive"
                    onClick={() => setDriverPendingDelete(driver)}
                  >
                    <Trash2 className="mr-2 h-4 w-4" />
                    Delete Driver
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </TableCell>
      </TableRow>
    );
  };

  const renderBody = () => {
    if (driversQuery.isLoading) {
      return LOADING_ROWS.map(key => (
        <TableRow
          key={key}
          className="hover:bg-muted/50 border-border/50"
        >
          <TableCell colSpan={COLUMN_COUNT}>
            <Skeleton className="h-4 w-full" />
          </TableCell>
        </TableRow>
      ));
    }
    if (driversQuery.isError) {
      return (
        <TableRow className="hover:bg-muted/50 border-border/50">
          <TableCell
            colSpan={COLUMN_COUNT}
            className="text-center text-muted-foreground"
          >
            {driversQuery.error?.message || "Unable to load drivers."}
            {" "}
            <Button
              variant="link"
              className="h-auto p-0"
              onClick={() => void driversQuery.refetch()}
            >
              Try again
            </Button>
          </TableCell>
        </TableRow>
      );
    }
    if (drivers.length === 0) {
      return (
        <TableRow className="hover:bg-muted/50 border-border/50">
          <TableCell
            colSpan={COLUMN_COUNT}
            className="text-center text-muted-foreground"
          >
            {hasActiveFilters ? "No drivers match your filters." : "No drivers have been added yet."}
          </TableCell>
        </TableRow>
      );
    }
    return drivers.map(renderRow);
  };

  return (
    <>
      <PageHeader
        title="Drivers"
        description="Driver records, contact details, and driving activity."
        align="start"
        actions={(
          <>
            <Button
              variant="outline"
              onClick={() => setIsBulkUploadOpen(true)}
            >
              <Upload className="h-4 w-4 mr-2" />
              Upload Drivers
            </Button>
            <Button
              variant="gradient"
              onClick={openAdd}
            >
              <Plus className="h-4 w-4 mr-2" />
              Add Driver
            </Button>
          </>
        )}
      />

      <div className="ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 mt-0 space-y-6">
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
          {kpiTiles.map(tile => (
            <div
              key={tile.label}
              className={TILE_CLASS}
            >
              <div className="p-4">
                <div className="flex items-center gap-3">
                  <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${tile.chip} shrink-0`}>
                    <tile.icon className={`h-5 w-5 ${tile.iconClass}`} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-muted-foreground">{tile.label}</p>
                    {driversSummaryQuery.isLoading
                      ? <Skeleton className="mt-1 h-7 w-12" />
                      : <p className={`text-xl font-bold mt-1${tile.valueClass} truncate`}>{tile.value ?? "-"}</p>}
                    {tile.caption && <p className="text-xs text-muted-foreground">{tile.caption}</p>}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
        {driversSummaryQuery.isError && (
          <p className="text-sm text-muted-foreground">
            Driver counts could not be loaded.
            {" "}
            <Button
              variant="link"
              className="h-auto p-0"
              onClick={() => void driversSummaryQuery.refetch()}
            >
              Try again
            </Button>
          </p>
        )}

        <div className={`${TILE_CLASS} bg-card/50 border-border/50`}>
          <div className="flex flex-col p-6 pb-4 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="space-y-1">
                <h3 className="text-base font-semibold leading-none tracking-tight text-foreground font-display flex items-center gap-2">
                  <Users className="h-5 w-5 text-primary" />
                  Drivers
                  {driversQuery.isLoading ? <Skeleton className="h-4 w-8" /> : ` (${totalDrivers})`}
                </h3>
                <p className="text-sm text-muted-foreground">Roster of drivers with licence, status and performance details.</p>
              </div>
              <ExportButton
                filename="drivers"
                rows={drivers}
                loadRows={async () => (await queryClient.fetchQuery(getAllDriversQueryOptions({ params: filterParams }))).map(toDriverRow)}
                disabled={driversQuery.isLoading}
                columns={[
                  {
                    header: "Name", accessor: "name",
                  },
                  {
                    header: "Phone", accessor: "phone",
                  },
                  {
                    header: "Email", accessor: row => row.email ?? "",
                  },
                  {
                    header: "License", accessor: "licenseNumber",
                  },
                  {
                    header: "License Expiry", accessor: row => row.licenseExpiryDate ?? "",
                  },
                  {
                    header: "Status", accessor: row => row.status ?? "",
                  },
                  {
                    header: "Behaviour Score (30 days)", accessor: row => formatScore(driverScore(row)),
                  },
                  {
                    header: "Completed Trips", accessor: row => row.completedTrips ?? "",
                  },
                  {
                    header: "Group", accessor: row => groupNameByDriver.get(row.id) ?? "",
                  },
                  {
                    header: "Date Added", accessor: row => row.createdAt ?? "",
                  },
                ]}
              />
            </div>
            <div className="flex flex-col gap-3 md:flex-row md:items-center">
              <div className="relative flex-1 min-w-0">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  aria-label="Search drivers"
                  placeholder="Search by name, phone, or license..."
                  value={searchQuery}
                  onChange={event => setSearchQuery(event.target.value)}
                  className="pl-10 bg-card/50 border-border/50"
                />
              </div>
              <Select
                value={statusFilter}
                onValueChange={setStatusFilter}
              >
                <SelectTrigger
                  aria-label="Filter by status"
                  className="h-10 rounded-xl px-3.5 w-full sm:w-[170px] bg-card/50 border-border/50"
                >
                  <SelectValue placeholder="All Statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  {DRIVER_STATUSES.map(status => (
                    <SelectItem
                      key={status}
                      value={status}
                      className="capitalize"
                    >
                      {status}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className="bg-card/50 border-border/50 relative"
                  >
                    <SlidersHorizontal className="h-4 w-4 mr-2" />
                    Filter
                    {activeFilterCount > 0 && (
                      <Badge
                        variant="secondary"
                        className="ml-2 h-5 px-1.5 text-[10px]"
                      >
                        {activeFilterCount}
                      </Badge>
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent
                  align="end"
                  className="w-72 space-y-4"
                >
                  <Label className="text-sm font-semibold">Only show drivers by...</Label>
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Checkbox
                        id="drv-flt-rating"
                        checked={ratingFilter !== "all"}
                        onCheckedChange={(c) => {
                          if (!c)
                            setRatingFilter("all");
                        }}
                      />
                      <Label
                        htmlFor="drv-flt-rating"
                        className="cursor-pointer text-xs"
                      >
                        Behaviour score (30 days)
                      </Label>
                    </div>
                    <Select
                      value={ratingFilter}
                      onValueChange={setRatingFilter}
                    >
                      <SelectTrigger className="h-9">
                        <SelectValue placeholder="All Scores" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Scores</SelectItem>
                        {SCORE_BAND_OPTIONS.map(option => (
                          <SelectItem
                            key={option.value}
                            value={option.value}
                          >
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Checkbox
                        id="drv-flt-trips"
                        checked={tripsFilter !== "all"}
                        onCheckedChange={(c) => {
                          if (!c)
                            setTripsFilter("all");
                        }}
                      />
                      <Label
                        htmlFor="drv-flt-trips"
                        className="cursor-pointer text-xs"
                      >
                        Trips completed
                      </Label>
                    </div>
                    <Select
                      value={tripsFilter}
                      onValueChange={setTripsFilter}
                    >
                      <SelectTrigger className="h-9">
                        <SelectValue placeholder="All Trip Counts" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Trip Counts</SelectItem>
                        {TRIP_BAND_OPTIONS.map(option => (
                          <SelectItem
                            key={option.value}
                            value={option.value}
                          >
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Checkbox
                        id="drv-flt-comm"
                        checked={commFilter !== "all"}
                        onCheckedChange={(c) => {
                          if (!c)
                            setCommFilter("all");
                        }}
                      />
                      <Label
                        htmlFor="drv-flt-comm"
                        className="cursor-pointer text-xs"
                      >
                        Preferred channel
                      </Label>
                    </div>
                    <Select
                      value={commFilter}
                      onValueChange={setCommFilter}
                    >
                      <SelectTrigger className="h-9">
                        <SelectValue placeholder="All Channels" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Channels</SelectItem>
                        <SelectItem value="whatsapp">WhatsApp</SelectItem>
                        <SelectItem value="sms">SMS</SelectItem>
                        <SelectItem value="email">Email</SelectItem>
                        <SelectItem value="voice">Voice</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full"
                    onClick={() => {
                      setCommFilter("all");
                      setRatingFilter("all");
                      setTripsFilter("all");
                    }}
                  >
                    Reset Filters
                  </Button>
                </PopoverContent>
              </Popover>
            </div>
          </div>
          <div className="p-0">
            <Table className="min-w-[1680px] [&_th]:px-6 [&_td]:px-6 [&_td]:py-5 [&_th]:whitespace-nowrap [&_td]:whitespace-nowrap">
              <TableHeader>
                <TableRow className="border-border/50 hover:bg-transparent">
                  <TableHead>Driver</TableHead>
                  <TableHead>Phone Number</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>License</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Behaviour Score (30 days)</TableHead>
                  <TableHead>Completed Trips</TableHead>
                  <TableHead>Group</TableHead>
                  <TableHead>Date Added</TableHead>
                  <TableHead className="w-[60px]" />
                </TableRow>
              </TableHeader>
              <TableBody>{renderBody()}</TableBody>
            </Table>
            {totalDrivers > FLEET_PAGE_SIZE && (
              <div className="px-6 pb-4">
                <FleetTablePager
                  page={page}
                  pageSize={FLEET_PAGE_SIZE}
                  total={totalDrivers}
                  onPageChange={setPage}
                />
              </div>
            )}
          </div>
        </div>
      </div>

      <DriverFormDialog
        open={isFormOpen}
        onOpenChange={setIsFormOpen}
        driver={formDriver}
        onSubmit={handleFormSubmit}
        isSubmitting={createDriver.isPending || updateDriver.isPending}
      />
      <BulkUploadDialog
        kind="driver"
        open={isBulkUploadOpen}
        onOpenChange={setIsBulkUploadOpen}
      />

      <DriverDetailsSheet
        open={isDetailsOpen}
        onOpenChange={setIsDetailsOpen}
        driver={selectedLocalDriver}
      />

      <Dialog
        open={isMessageOpen}
        onOpenChange={setIsMessageOpen}
      >
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Mail className="h-5 w-5 text-primary" />
              Send SMS to
              {" "}
              {selectedDriver?.name}
            </DialogTitle>
            <DialogDescription>
              Send a text message to the driver through the notification service.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="flex items-center gap-3 rounded-lg bg-muted/50 p-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-primary to-accent text-sm font-medium text-white">
                {getInitials(selectedDriver?.name)}
              </div>
              <div>
                <p className="font-medium">{selectedDriver?.name}</p>
                <p className="text-sm text-muted-foreground">{selectedDriver?.phone}</p>
              </div>
            </div>
            <div className="space-y-2">
              <Label
                htmlFor="driver-message"
                required
              >
                Message
              </Label>
              <Textarea
                id="driver-message"
                placeholder="Type your message here..."
                value={messageContent}
                onChange={(event) => {
                  setMessageContent(event.target.value);
                  setConfirmingSms(false);
                }}
                rows={4}
              />
            </div>
            <MessageCostNote
              channel="sms"
              query={smsCost}
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsMessageOpen(false)}
              disabled={sendMessage.isPending}
            >
              Cancel
            </Button>
            <Button
              variant="gradient"
              loading={sendMessage.isPending}
              disabled={!user?.tenantId || !messageContent.trim() || sendMessage.isPending || !canSendAt(smsCost.data)}
              onClick={() => void handleSendSms()}
            >
              <Send className="mr-2 h-4 w-4" />
              {confirmingSms ? `Confirm: ${sendLabel(smsCost.data).replace(
                /^Send/,
                "send",
              )}` : sendLabel(smsCost.data)}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(driverPendingSuspend)}
        onOpenChange={(open) => {
          if (!open && !suspendDriver.isPending)
            setDriverPendingSuspend(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Suspend this driver?</AlertDialogTitle>
            <AlertDialogDescription>
              {driverPendingSuspend?.name}
              {" "}
              will be set to suspended and cannot be assigned to new jobs.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={suspendDriver.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={suspendDriver.isPending}
              onClick={(event) => {
                event.preventDefault();
                if (driverPendingSuspend)
                  handleSuspend(driverPendingSuspend);
              }}
            >
              Suspend Driver
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <DeleteDriverDialog
        driver={driverPendingDelete}
        onClose={() => setDriverPendingDelete(null)}
      />
    </>
  );
}
