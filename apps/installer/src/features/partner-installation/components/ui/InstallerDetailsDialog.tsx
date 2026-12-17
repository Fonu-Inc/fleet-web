import type { ReactNode } from "react";
import type { InstallerStatus } from "@/shared/utils/partnerDemoSeed";
import { useQuery } from "@tanstack/react-query";
import { CITIES_BY_STATE } from "@truckmoov/api/auth";
import {
  partnerInstallerReportsQueryOptions, useAcknowledgePartnerInstallerReport,
} from "@truckmoov/api/auth/device-partner";
import { formatDayMonthYearTime } from "@truckmoov/app-core/utils/time-utils";
import {
  AlertTriangle, Pencil,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
  Alert, AlertDescription,
} from "@/components/shadcn/alert";
import { Button } from "@/components/shadcn/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import { InstallerAvatar } from "@/features/partner-installation/components/ui/InstallerAvatar";
import {
  INSTALLER_CAPABILITIES, kycDone, kycStatus, REPORT_REASON_LABEL, TIME_SLOTS, WORKING_DAYS,
} from "@/features/partner-installation/utils/installers";
import {
  CitySelect, StateSelect,
} from "@/shared/components/ui/LocationSelects";
import { MultiSelect } from "@/shared/components/ui/MultiSelect";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { usePartnerProfileStore } from "@/shared/stores/partnerProfileStore";
import { usePartnerStore } from "@/shared/stores/partnerStore";

type EditForm = {
  firstName: string;
  middleName: string;
  lastName: string;
  email: string;
  phone: string;
  state: string;
  city: string;
  lga: string;
  serviceAreas: string[];
  capabilities: string[];
  workingDays: string[];
  timeSlots: string[];
};

function validate(f: EditForm) {
  const e: Partial<Record<keyof EditForm, string>> = {};
  if (!f.firstName.trim())
    e.firstName = "Enter a first name.";
  if (!f.lastName.trim())
    e.lastName = "Enter a last name.";
  if (!/^\S[^\s@]*@\S[^\s.]*\.\S+$/.test(f.email.trim()))
    e.email = "Enter a valid email address.";
  if (f.phone.trim().length < 7)
    e.phone = "Enter a valid phone number.";
  if (!f.state)
    e.state = "Select a state.";
  if (!f.city)
    e.city = "Select a city.";
  if (!f.lga)
    e.lga = "Select a local government area.";
  if (!f.serviceAreas.length)
    e.serviceAreas = "Select at least one service area.";
  if (!f.capabilities.length)
    e.capabilities = "Select at least one capability.";
  return e;
}

/** ponytail: the design lists LGAs per city; we only have LGAs per state (`CITIES_BY_STATE`). */
const areasFor = (state: string): string[] => (CITIES_BY_STATE as Record<string, string[]>)[state] ?? [];

function Section({
  title, children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3 rounded-xl border p-4 text-sm">
      <h3 className="text-sm font-semibold">{title}</h3>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

function Field({
  k, v,
}: {
  k: string;
  v: ReactNode;
}) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{k}</p>
      <div className="font-medium break-words">{v === 0 ? 0 : v || "-"}</div>
    </div>
  );
}

/** The store keeps one full name: first word, last word, and anything between as the middle name. */
function splitName(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return {
    first: parts[0] ?? "",
    middle: parts.length > 2 ? parts.slice(
      1,
      -1,
    ).join(" ") : "",
    last: parts.length > 1 ? parts[parts.length - 1] : "",
  };
}

/** View Installer Details: profile, with Edit, Suspend / Reinstate and Remove for the partner. */
export function InstallerDetailsDialog({
  installerId, onOpenChange,
}: {
  installerId: string | null;
  onOpenChange: (open: boolean) => void;
}) {
  const installers = usePartnerStore(s => s.installers);
  const installations = usePartnerStore(s => s.installations);
  const updateInstaller = usePartnerStore(s => s.updateInstaller);
  const partnerName = usePartnerProfileStore(s => s.profile.organizationName);
  const setInstallerStatus = usePartnerStore(s => s.setInstallerStatus);
  const [
    form,
    setForm,
  ] = useState<EditForm | null>(null);
  const [
    errors,
    setErrors,
  ] = useState<Partial<Record<keyof EditForm, string>>>({});
  const [
    confirmRemove,
    setConfirmRemove,
  ] = useState(false);
  const reports = useQuery({
    ...partnerInstallerReportsQueryOptions({
      installerId: installerId ?? "", limit: 100,
    }),
    enabled: !!installerId,
  }).data?.items ?? [];
  const acknowledge = useAcknowledgePartnerInstallerReport();

  const p = installers.find(i => i.id === installerId);
  if (!p)
    return null;

  const done = kycDone(p);
  const currentJobs = done ? installations.filter(j => j.installerId === p.id && j.status !== "Completed" && j.status !== "Cancelled").length : 0;
  const canEdit = p.status !== "Removed" && done;
  const name = splitName(p.name);

  const patch = (next: Partial<EditForm>) => setForm(f => f && {
    ...f,
    ...next,
  });
  const err = (k: keyof EditForm) => errors[k] ? <p className="text-xs text-destructive">{errors[k]}</p> : null;

  const startEdit = () => {
    setErrors({});
    setConfirmRemove(false);
    setForm({
      firstName: name.first,
      middleName: name.middle,
      lastName: name.last,
      email: p.email,
      phone: p.phone,
      state: p.states[0] ?? "",
      city: p.cities[0] ?? "",
      lga: p.lga ?? "",
      serviceAreas: [...p.serviceAreas],
      capabilities: [...p.capabilities],
      workingDays: [...p.workingDays],
      timeSlots: [...p.timeSlots],
    });
  };

  const save = async () => {
    if (!form)
      return;
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length)
      return;
    const sameState = form.state === p.states[0];
    const result = await updateInstaller(
      p.id,
      {
        name: [
          form.firstName,
          form.middleName,
          form.lastName,
        ].map(part => part.trim()).filter(Boolean).join(" "),
        email: form.email.trim(),
        phone: form.phone.trim(),
        states: sameState ? p.states : [form.state],
        cities: sameState && form.city === p.cities[0] ? p.cities : [form.city],
        lga: form.lga,
        serviceAreas: form.serviceAreas,
        capabilities: form.capabilities,
        workingDays: form.workingDays,
        timeSlots: form.timeSlots,
        maxJobs: p.maxJobs,
      },
    );
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success("Installer details updated.");
    setForm(null);
  };

  const pending = reports.filter(r => !r.acknowledgedAt);
  const acknowledgeAll = async () => {
    try {
      await Promise.all(pending.map(r => acknowledge.mutateAsync(r.id)));
      toast.success("Report acknowledged.");
    }
    catch (error) {
      toast.error((error as { message?: string })?.message ?? "Something went wrong.");
    }
  };

  const changeStatus = async (status: InstallerStatus, message: string) => {
    const result = await setInstallerStatus(
      p.id,
      status,
    );
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success(message);
    if (status === "Removed")
      onOpenChange(false);
  };

  return (
    <Dialog
      open={!!installerId}
      onOpenChange={(o) => {
        setForm(null);
        setErrors({});
        setConfirmRemove(false);
        onOpenChange(o);
      }}
    >
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-3 pr-6">
            <InstallerAvatar
              installer={p}
              size="details"
            />
            <div className="min-w-0 flex-1">
              <DialogTitle>{form ? "Edit Installer Details" : p.name}</DialogTitle>
              <DialogDescription>{form ? `Update ${p.name}'s details, service areas and capabilities.` : "Installer profile"}</DialogDescription>
            </div>
            {canEdit && !form && (
              <Button
                variant="outline"
                size="sm"
                className="shrink-0"
                onClick={startEdit}
              >
                <Pencil className="mr-2 h-4 w-4" />
                {" "}
                Edit Installer Details
              </Button>
            )}
          </div>
        </DialogHeader>

        {!form && !!reports.length && (
          <section className="space-y-2 rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm">
            <h3 className="flex items-center gap-2 font-semibold text-destructive">
              <AlertTriangle className="h-4 w-4" />
              {" "}
              Report Issue
            </h3>
            {reports.map(r => (
              <div key={r.id}>
                <p className="text-xs text-muted-foreground">
                  {`Reported ${formatDayMonthYearTime(r.createdAt)} by ${r.reportedBy.email}`}
                </p>
                <p>
                  <span className="text-muted-foreground">Reason: </span>
                  {REPORT_REASON_LABEL[r.reason] ?? r.reason}
                  {r.details && `: ${r.details}`}
                </p>
                {r.acknowledgedAt && <p className="text-xs text-muted-foreground">{`Acknowledged ${formatDayMonthYearTime(r.acknowledgedAt)}`}</p>}
              </div>
            ))}
            {!!pending.length && (
              <div className="flex justify-end">
                <Button
                  size="sm"
                  disabled={acknowledge.isPending}
                  onClick={acknowledgeAll}
                >
                  Acknowledge Report
                </Button>
              </div>
            )}
          </section>
        )}

        {form
          ? (
              <>
                <Section title="Personal Information">
                  {([
                    [
                      "firstName",
                      "First Name",
                    ],
                    [
                      "middleName",
                      "Middle Name (Optional)",
                    ],
                    [
                      "lastName",
                      "Last Name",
                    ],
                    [
                      "email",
                      "Email",
                    ],
                    [
                      "phone",
                      "Phone Number",
                    ],
                  ] as const).map(([
                    key,
                    label,
                  ]) => (
                    <div
                      key={key}
                      className="space-y-1.5"
                    >
                      <Label htmlFor={`ie-${key}`}>{label}</Label>
                      <Input
                        id={`ie-${key}`}
                        type={key === "email" ? "email" : undefined}
                        value={form[key]}
                        onChange={e => patch({ [key]: e.target.value })}
                      />
                      {err(key)}
                    </div>
                  ))}
                </Section>
                <Section title="Location and Service Areas">
                  <div className="space-y-1.5">
                    <Label>State</Label>
                    <StateSelect
                      value={form.state}
                      onChange={state => setForm(f => f && {
                        ...f,
                        state,
                        city: state === f.state ? f.city : "",
                        lga: state === f.state ? f.lga : "",
                        serviceAreas: state === f.state ? f.serviceAreas : [],
                      })}
                    />
                    {err("state")}
                  </div>
                  <div className="space-y-1.5">
                    <Label>City</Label>
                    <CitySelect
                      state={form.state}
                      value={form.city}
                      onChange={city => setForm(f => f && {
                        ...f,
                        city,
                        lga: city === f.city ? f.lga : "",
                        serviceAreas: city === f.city ? f.serviceAreas : [],
                      })}
                    />
                    {err("city")}
                  </div>
                  <div className="space-y-1.5">
                    <Label>Local Government Area</Label>
                    <CitySelect
                      state={form.city ? form.state : ""}
                      value={form.lga}
                      onChange={lga => patch({ lga })}
                    />
                    {err("lga")}
                  </div>
                  <div className="space-y-1.5">
                    <Label>Service Areas</Label>
                    <MultiSelect
                      options={areasFor(form.state)}
                      value={form.serviceAreas}
                      onChange={serviceAreas => patch({ serviceAreas })}
                      className="h-auto min-h-10 py-1.5"
                      placeholder={form.state && form.city ? "Select service areas" : "Select state and city first"}
                      disabled={!form.state || !form.city}
                    />
                    {err("serviceAreas")}
                  </div>
                </Section>
                <Section title="Installer Capabilities and Work Schedule">
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label>Installer Capabilities</Label>
                    <MultiSelect
                      className="h-auto min-h-10 py-1.5"
                      options={INSTALLER_CAPABILITIES}
                      value={form.capabilities}
                      onChange={capabilities => patch({ capabilities })}
                      placeholder="Select capabilities"
                    />
                    {err("capabilities")}
                  </div>
                  <div className="space-y-1.5">
                    <Label>Working Days</Label>
                    <MultiSelect
                      className="h-auto min-h-10 py-1.5"
                      options={WORKING_DAYS}
                      value={form.workingDays}
                      onChange={days => patch({ workingDays: WORKING_DAYS.filter(d => days.includes(d)) })}
                      placeholder="Select working days"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Working Hours</Label>
                    <MultiSelect
                      className="h-auto min-h-10 py-1.5"
                      options={TIME_SLOTS}
                      value={form.timeSlots}
                      onChange={slots => patch({ timeSlots: TIME_SLOTS.filter(t => slots.includes(t)) })}
                      placeholder="Select working hours"
                    />
                  </div>
                </Section>
              </>
            )
          : (
              <>
                <Section title="Personal Information">
                  <Field
                    k="Device Partner"
                    v={partnerName}
                  />
                  <Field
                    k="First Name"
                    v={name.first}
                  />
                  <Field
                    k="Middle Name"
                    v={name.middle}
                  />
                  <Field
                    k="Last Name"
                    v={name.last}
                  />
                  <Field
                    k="Email Address"
                    v={p.email}
                  />
                  <Field
                    k="Phone Number"
                    v={p.phone}
                  />
                </Section>
                <Section title="Location and Service Areas">
                  {/* ponytail: installers carry no residential address yet. */}
                  <Field
                    k="Residential Address"
                    v={null}
                  />
                  <Field
                    k="State"
                    v={done && p.states.join(", ")}
                  />
                  <Field
                    k="City"
                    v={done && p.cities.join(", ")}
                  />
                  <Field
                    k="Local Government Area"
                    v={done && p.lga}
                  />
                  <Field
                    k="Service Areas"
                    v={done && p.serviceAreas.join(", ")}
                  />
                </Section>
                <Section title="Installer Capabilities and Work Schedule">
                  <div className="sm:col-span-2">
                    <Field
                      k="Installer Capabilities"
                      v={p.capabilities.join(", ")}
                    />
                  </div>
                  <Field
                    k="Working Days"
                    v={p.workingDays.join(", ")}
                  />
                  <Field
                    k="Working Hours"
                    v={p.timeSlots.join(", ")}
                  />
                </Section>
              </>
            )}

        <Section title={form ? "Jobs and Account (recorded, not editable)" : "Jobs and Account"}>
          <Field
            k="Current Jobs"
            v={currentJobs}
          />
          <Field
            k="Completed Jobs"
            v={done ? p.completedJobs : 0}
          />
          <Field
            k="Average Rating"
            v={done ? (p.rating ? `${p.rating.toFixed(1)} / 5` : "No ratings yet") : "—"}
          />
          <Field
            k="KYC"
            v={<StatusBadge value={kycStatus(p)} />}
          />
          <Field
            k="Account Status"
            v={<StatusBadge value={p.status} />}
          />
        </Section>

        {confirmRemove && (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              Remove
              {" "}
              {p.name}
              ? They will leave your installer list and can no longer be assigned installation jobs.
            </AlertDescription>
          </Alert>
        )}

        <DialogFooter className="gap-2">
          {form
            ? (
                <>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setForm(null);
                      setErrors({});
                    }}
                  >
                    Cancel
                  </Button>
                  <Button onClick={save}>Save Changes</Button>
                </>
              )
            : (
                <>
                  {p.status !== "Removed" && (confirmRemove
                    ? (
                        <>
                          <Button
                            variant="outline"
                            onClick={() => setConfirmRemove(false)}
                          >
                            Cancel
                          </Button>
                          <Button
                            variant="destructive"
                            onClick={() => {
                              setConfirmRemove(false);
                              changeStatus(
                                "Removed",
                                "Installer removed.",
                              );
                            }}
                          >
                            Confirm Remove
                          </Button>
                        </>
                      )
                    : (
                        <Button
                          variant="outline"
                          className="text-destructive"
                          onClick={() => setConfirmRemove(true)}
                        >
                          Remove
                        </Button>
                      ))}
                  {!confirmRemove && p.status === "Suspended" && (
                    <Button onClick={() => changeStatus(
                      "Active",
                      "Installer reinstated.",
                    )}
                    >
                      Reinstate
                    </Button>
                  )}
                  {!confirmRemove && p.status === "Active" && (
                    <Button
                      variant="destructive"
                      onClick={() => changeStatus(
                        "Suspended",
                        "Installer suspended.",
                      )}
                    >
                      Suspend
                    </Button>
                  )}
                </>
              )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
