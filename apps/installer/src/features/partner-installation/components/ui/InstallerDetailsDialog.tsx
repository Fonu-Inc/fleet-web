import type { ReactNode } from "react";
import type { InstallerStatus } from "@/shared/utils/partnerDemoSeed";
import { CITIES_BY_STATE } from "@truckmoov/api/auth";
import {
  AlertTriangle, Pencil,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
  Alert, AlertDescription,
} from "@/components/shadcn/alert";
import { Button } from "@/components/shadcn/button";
import { Checkbox } from "@/components/shadcn/checkbox";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import { InstallerAvatar } from "@/features/partner-installation/components/ui/InstallerAvatar";
import {
  INSTALLER_CAPABILITIES, kycDone, kycStatus, TIME_SLOTS, WORKING_DAYS,
} from "@/features/partner-installation/utils/installers";
import {
  CitySelect, StateSelect,
} from "@/shared/components/ui/LocationSelects";
import { MultiSelect } from "@/shared/components/ui/MultiSelect";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { usePartnerStore } from "@/shared/stores/partnerStore";

type EditForm = {
  firstName: string;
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
  maxJobs: number;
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
  if (!f.workingDays.length)
    e.workingDays = "Select at least one working day.";
  if (!f.timeSlots.length)
    e.timeSlots = "Select at least one time slot.";
  if (!Number.isInteger(f.maxJobs) || f.maxJobs < 1 || f.maxJobs > 20)
    e.maxJobs = "Enter a whole number from 1 to 20.";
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
      <div className="font-medium break-words">{v || "-"}</div>
    </div>
  );
}

function toggle(list: string[], item: string, on: boolean) {
  return on ? [
    ...list,
    item,
  ] : list.filter(x => x !== item);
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

  const p = installers.find(i => i.id === installerId);
  if (!p)
    return null;

  const done = kycDone(p);
  const currentJobs = done ? installations.filter(j => j.installerId === p.id && j.status !== "Completed" && j.status !== "Cancelled").length : 0;
  const canEdit = p.status !== "Removed" && done;
  const [
    first,
    ...rest
  ] = p.name.trim().split(/\s+/);

  const patch = (next: Partial<EditForm>) => setForm(f => f && {
    ...f,
    ...next,
  });
  const err = (k: keyof EditForm) => errors[k] ? <p className="text-xs text-destructive">{errors[k]}</p> : null;

  const startEdit = () => {
    setErrors({});
    setConfirmRemove(false);
    setForm({
      firstName: first ?? "",
      lastName: rest.join(" "),
      email: p.email,
      phone: p.phone,
      state: p.states[0] ?? "",
      city: p.cities[0] ?? "",
      lga: p.lga ?? "",
      serviceAreas: [...p.serviceAreas],
      capabilities: [...p.capabilities],
      workingDays: [...p.workingDays],
      timeSlots: [...p.timeSlots],
      maxJobs: p.maxJobs,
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
        name: `${form.firstName.trim()} ${form.lastName.trim()}`,
        email: form.email.trim(),
        phone: form.phone.trim(),
        states: sameState ? p.states : [form.state],
        cities: sameState && form.city === p.cities[0] ? p.cities : [form.city],
        lga: form.lga,
        serviceAreas: form.serviceAreas,
        capabilities: form.capabilities,
        workingDays: WORKING_DAYS.filter(d => form.workingDays.includes(d)),
        timeSlots: TIME_SLOTS.filter(t => form.timeSlots.includes(t)),
        maxJobs: form.maxJobs,
      },
    );
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success("Installer details updated.");
    setForm(null);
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
              <DialogDescription>{form ? `Update ${p.name}'s details, service areas and working schedule.` : "Installer profile"}</DialogDescription>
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
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label>Capabilities</Label>
                    <MultiSelect
                      className="h-auto min-h-10 py-1.5"
                      options={INSTALLER_CAPABILITIES}
                      value={form.capabilities}
                      onChange={capabilities => patch({ capabilities })}
                      placeholder="Select capabilities"
                    />
                    {err("capabilities")}
                  </div>
                </Section>
                <Section title="Working Schedule">
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label>Working Days</Label>
                    <div className="flex flex-wrap gap-3">
                      {WORKING_DAYS.map(d => (
                        <label
                          key={d}
                          className="flex items-center gap-1.5"
                        >
                          <Checkbox
                            checked={form.workingDays.includes(d)}
                            onCheckedChange={on => patch({
                              workingDays: toggle(
                                form.workingDays,
                                d,
                                !!on,
                              ),
                            })}
                          />
                          {d}
                        </label>
                      ))}
                    </div>
                    {err("workingDays")}
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label>Available Time Slots</Label>
                    <div className="flex flex-wrap gap-3">
                      {TIME_SLOTS.map(t => (
                        <label
                          key={t}
                          className="flex items-center gap-1.5"
                        >
                          <Checkbox
                            checked={form.timeSlots.includes(t)}
                            onCheckedChange={on => patch({
                              timeSlots: toggle(
                                form.timeSlots,
                                t,
                                !!on,
                              ),
                            })}
                          />
                          {t}
                        </label>
                      ))}
                    </div>
                    {err("timeSlots")}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="ie-max">Maximum Simultaneous Jobs</Label>
                    <Input
                      id="ie-max"
                      type="number"
                      min={1}
                      max={20}
                      value={form.maxJobs}
                      onChange={e => patch({ maxJobs: Number(e.target.value) })}
                    />
                    {err("maxJobs")}
                  </div>
                </Section>
              </>
            )
          : (
              <>
                <Section title="Personal Information">
                  <Field
                    k="First Name"
                    v={first}
                  />
                  <Field
                    k="Last Name"
                    v={rest.join(" ")}
                  />
                  <Field
                    k="Email"
                    v={p.email}
                  />
                  <Field
                    k="Phone Number"
                    v={p.phone}
                  />
                </Section>
                <Section title="Location and Service Areas">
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
                  <div className="sm:col-span-2">
                    <Field
                      k="Capabilities"
                      v={done && p.capabilities.join(", ")}
                    />
                  </div>
                </Section>
                <Section title="Working Schedule">
                  <Field
                    k="Working Days"
                    v={done && p.workingDays.join(", ")}
                  />
                  <Field
                    k="Available Time Slots"
                    v={done && p.timeSlots.join(", ")}
                  />
                  <Field
                    k="Maximum Simultaneous Jobs"
                    v={done && p.maxJobs}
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
