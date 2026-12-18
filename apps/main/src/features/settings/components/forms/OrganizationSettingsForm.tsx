import type { ReactNode } from "react";
import type { OrganizationSettingsFormValues } from "./organizationSettingsFormConfig";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import {
  CITIES_BY_STATE,
  getOrganizationSettingsQueryOptions,
  getProfileQueryOptions,
  NIGERIAN_STATES,
  useUpdateOrganizationSettings,
  useUpdateProfile,
  useUploadMedia,
} from "@truckmoov/api/auth";
import {
  Globe, ImageIcon, Save, Upload,
} from "lucide-react";

import {
  useEffect, useRef,
} from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import {
  Avatar, AvatarFallback, AvatarImage,
} from "@/components/shadcn/avatar";
import { Button } from "@/components/shadcn/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/shadcn/form";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn/select";
import { Separator } from "@/components/shadcn/separator";
import { Skeleton } from "@/components/shadcn/skeleton";
import { Textarea } from "@/components/shadcn/textarea";
import { OrganizationAccountSecurityCard } from "@/features/settings/components/ui/OrganizationAccountSecurityCard";
import {
  EMPTY_ORGANIZATION_SETTINGS,
  isValidOrganizationImage,
  isValidProfileImage,
  joinPersonName,
  ORGANIZATION_IMAGE_TYPES,
  ORGANIZATION_SETTINGS_FORM_ID,
  organizationSettingsSchema,
  organizationSettingsToFormValues,
  organizationSettingsToPayload,
  PROFILE_IMAGE_TYPES,
} from "./organizationSettingsFormConfig";

/** The design app's card surface — the shared `Card` adds its own border/shadow. */
const CARD_CLASS = "rounded-2xl surface-sleek text-card-foreground bg-card/50 border-border/50";
const CARD_HEADER_CLASS = "flex flex-col space-y-1.5 p-6 pb-4";
const CARD_TITLE_CLASS = "text-base font-semibold leading-none tracking-tight text-foreground font-display";

const TIMEZONE_OPTIONS = [
  {
    value: "Africa/Lagos", label: "West Africa Time (GMT+1)",
  },
  {
    value: "Africa/Johannesburg", label: "South Africa Standard Time (GMT+2)",
  },
  {
    value: "Africa/Nairobi", label: "East Africa Time (GMT+3)",
  },
  {
    value: "Europe/London", label: "Greenwich Mean Time (GMT)",
  },
];

const LANGUAGE_OPTIONS = [
  {
    value: "en", label: "English",
  },
  {
    value: "ha", label: "Hausa",
  },
  {
    value: "yo", label: "Yoruba",
  },
  {
    value: "ig", label: "Igbo",
  },
  {
    value: "pcm", label: "Nigerian Pidgin",
  },
];

function getErrorMessage(error: unknown, fallback: string) {
  if (error && typeof error === "object" && "message" in error && typeof error.message === "string") {
    return error.message;
  }
  return fallback;
}

function LoadingCards() {
  return (
    <>
      {[
        "profile-image",
        "organization-profile",
        "display-preferences",
      ].map(key => (
        <div
          key={key}
          className={CARD_CLASS}
        >
          <div className={CARD_HEADER_CLASS}>
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-4 w-80 max-w-full" />
          </div>
          <div className="p-6 pt-0">
            <Skeleton className="h-20 w-full" />
          </div>
        </div>
      ))}
    </>
  );
}

/**
 * The Organization tab (`/settings`): every card inside the design app's panel,
 * in its order — Profile Image, Telecom Master Number, Organization Profile,
 * Account & Security, Display Preferences. One form holds the org settings so
 * the profile save never sends a stale timezone/language or profile image.
 */
export function OrganizationSettingsForm({
  telecomMaster, individual = false,
}: {
  /** An owner operator's account: the design app's personal "Profile Details" card, no logo. */
  individual?: boolean;
  /** The Telecom Master Number card, placed after Profile Image as in the design. */
  telecomMaster?: ReactNode;
}) {
  const photoInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const settingsQuery = useQuery(getOrganizationSettingsQueryOptions());
  const profileQuery = useQuery({
    ...getProfileQueryOptions(),
    enabled: individual,
  });
  const personName = individual
    ? (profileQuery.data?.data?.profile as { fullName?: string | null } | undefined)?.fullName ?? null
    : null;
  const photoUploadMutation = useUploadMedia();
  const logoUploadMutation = useUploadMedia();
  const updateMutation = useUpdateOrganizationSettings();
  const updateProfileMutation = useUpdateProfile();
  // Profile image and display preferences save on their own (their cards have no button).
  const instantUpdateMutation = useUpdateOrganizationSettings();
  const form = useForm<OrganizationSettingsFormValues>({
    resolver: zodResolver(organizationSettingsSchema),
    defaultValues: EMPTY_ORGANIZATION_SETTINGS,
  });

  useEffect(
    () => {
      if (settingsQuery.data?.data && !form.formState.isDirty) {
        form.reset(organizationSettingsToFormValues(
          settingsQuery.data.data,
          personName,
        ));
      }
    },
    [
      form,
      form.formState.isDirty,
      settingsQuery.data,
      personName,
    ],
  );

  async function handlePhotoChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file)
      return;

    if (!isValidProfileImage(file)) {
      toast.error("Upload a PNG, JPG, SVG or WebP image up to 2MB.");
      return;
    }

    try {
      const response = await photoUploadMutation.mutateAsync(file);
      const profilePictureUrl = response.data.url;
      await instantUpdateMutation.mutateAsync({ data: { branding: { profilePictureUrl } } });
      form.setValue(
        "profilePictureUrl",
        profilePictureUrl,
      );
      toast.success("Profile image updated.");
    }
    catch (error) {
      toast.error(getErrorMessage(
        error,
        "Unable to upload image.",
      ));
    }
  }

  async function handleLogoChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file)
      return;

    if (!isValidOrganizationImage(file)) {
      toast.error("Upload a PNG or JPG image up to 2MB.");
      return;
    }

    try {
      const response = await logoUploadMutation.mutateAsync(file);
      form.setValue(
        "logoUrl",
        response.data.url,
        {
          shouldDirty: true, shouldValidate: true,
        },
      );
      toast.success("Logo uploaded. Save changes to apply it.");
    }
    catch (error) {
      toast.error(getErrorMessage(
        error,
        "Unable to upload image.",
      ));
    }
  }

  function handleDisplayPreferenceChange(key: "timezone" | "language", value: string) {
    form.setValue(
      key,
      value,
    );
    instantUpdateMutation.mutate(
      { data: { defaults: { [key]: value } } },
      {
        onSuccess: () => toast.success("Display preferences saved."),
        onError: error => toast.error(error.message),
      },
    );
  }

  async function onSubmit(submitted: OrganizationSettingsFormValues) {
    let values = submitted;
    if (individual) {
      if (!submitted.firstName) {
        form.setError(
          "firstName",
          { message: "First name is required." },
        );
      }
      if (!submitted.lastName) {
        form.setError(
          "lastName",
          { message: "Last name is required." },
        );
      }
      if (!submitted.firstName || !submitted.lastName)
        return;
      values = {
        ...submitted, organizationName: joinPersonName(submitted),
      };
    }
    try {
      const [response] = await Promise.all([
        updateMutation.mutateAsync(organizationSettingsToPayload(
          values,
          individual,
        )),
        // An owner operator's Full Name is their own name too: the team list, audit log and tickets show it.
        individual ? updateProfileMutation.mutateAsync({ data: { fullName: values.organizationName } }) : null,
      ]);
      form.reset(organizationSettingsToFormValues(
        response.data,
        individual ? values.organizationName : null,
      ));
      toast.success(individual ? "Profile saved successfully." : "Organization settings saved successfully.");
    }
    catch (error) {
      toast.error(getErrorMessage(
        error,
        "Unable to save settings.",
      ));
    }
  }

  if (settingsQuery.isPending)
    return <LoadingCards />;

  if (settingsQuery.isError) {
    return (
      <div className={CARD_CLASS}>
        <div className={CARD_HEADER_CLASS}>
          <h3 className={CARD_TITLE_CLASS}>Organization Profile</h3>
          <p className="text-sm text-muted-foreground">We could not load your organization settings.</p>
        </div>
        <div className="p-6 pt-0 space-y-4">
          <p className="text-sm text-destructive">{settingsQuery.error.message}</p>
          <Button
            type="button"
            variant="outline"
            onClick={() => settingsQuery.refetch()}
          >
            Try again
          </Button>
        </div>
      </div>
    );
  }

  const organizationName = form.watch("organizationName");
  const logoUrl = form.watch("logoUrl");
  const profilePictureUrl = form.watch("profilePictureUrl");
  const selectedState = form.watch("state");
  const savedCity = form.watch("city");
  // The city typed at onboarding may not be one of the state's LGAs; keep it pickable.
  const stateCities = CITIES_BY_STATE[selectedState] ?? [];
  const cityOptions = savedCity && !stateCities.includes(savedCity) ? [
    savedCity,
    ...stateCities,
  ] : stateCities;
  const timezone = form.watch("timezone");
  const language = form.watch("language");

  return (
    <>
      <div className={CARD_CLASS}>
        <div className={CARD_HEADER_CLASS}>
          <h3 className={`${CARD_TITLE_CLASS} flex items-center gap-2`}>
            <ImageIcon className="h-5 w-5" />
            Profile Image
          </h3>
          <p className="text-sm text-muted-foreground">Upload your profile picture. It will appear in the sidebar and header.</p>
        </div>
        <div className="p-6 pt-0">
          <div className="flex items-center gap-6">
            <Avatar className="h-20 w-20 rounded-lg">
              <AvatarImage
                src={profilePictureUrl || undefined}
                alt="Profile"
              />
              <AvatarFallback className="bg-primary/20 text-primary text-xl rounded-lg">Photo</AvatarFallback>
            </Avatar>
            <div className="space-y-2">
              <input
                ref={photoInputRef}
                type="file"
                accept={PROFILE_IMAGE_TYPES.join(",")}
                className="hidden"
                aria-label="Upload profile photo"
                onChange={handlePhotoChange}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                loading={photoUploadMutation.isPending}
                onClick={() => photoInputRef.current?.click()}
              >
                <Upload className="h-4 w-4 mr-2" />
                Upload Photo
              </Button>
              <p className="text-xs text-muted-foreground">PNG, JPG, SVG or WebP. Max 2MB.</p>
            </div>
          </div>
        </div>
      </div>

      {telecomMaster}

      <div className={CARD_CLASS}>
        <div className={CARD_HEADER_CLASS}>
          <h3 className={CARD_TITLE_CLASS}>{individual ? "Profile Details" : "Organization Profile"}</h3>
          <p className="text-sm text-muted-foreground">{individual ? "Manage your personal information" : "Manage your organization's information and branding"}</p>
        </div>
        <Form {...form}>
          <form
            id={ORGANIZATION_SETTINGS_FORM_ID}
            onSubmit={form.handleSubmit(onSubmit)}
            className="p-6 pt-0 space-y-6"
          >
            {!individual && (
              <>
                <div className="flex items-center gap-6">
                  <Avatar className="h-20 w-20">
                    <AvatarImage
                      src={logoUrl || "/placeholder.svg"}
                      alt={organizationName || "Organization"}
                    />
                  </Avatar>
                  <div>
                    <input
                      ref={logoInputRef}
                      type="file"
                      accept={ORGANIZATION_IMAGE_TYPES.join(",")}
                      className="hidden"
                      aria-label="Upload organization logo"
                      onChange={handleLogoChange}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      loading={logoUploadMutation.isPending}
                      onClick={() => logoInputRef.current?.click()}
                    >
                      <Upload className="h-4 w-4 mr-2" />
                      Upload Logo
                    </Button>
                    <p className="text-xs text-muted-foreground mt-2">PNG, JPG up to 2MB</p>
                  </div>
                </div>

                <Separator />
              </>
            )}

            {individual
              ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div
                      className="sm:col-span-2 md:col-span-2"
                      data-testid="person-name-fields"
                    >
                      <div className="grid gap-4 sm:grid-cols-3">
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
                        ] as const).map(([
                          name,
                          label,
                        ]) => (
                          <FormField
                            key={name}
                            control={form.control}
                            name={name}
                            render={({ field }) => (
                              <FormItem className="space-y-1.5">
                                <FormLabel>{label}</FormLabel>
                                <FormControl>
                                  <Input
                                    maxLength={60}
                                    {...field}
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        ))}
                      </div>
                    </div>
                    <FormField
                      control={form.control}
                      name="contactEmail"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Email Address</FormLabel>
                          <FormControl>
                            <Input
                              type="email"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="phoneNumber"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Phone Number</FormLabel>
                          <FormControl><Input {...field} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="address"
                      render={({ field }) => (
                        <FormItem className="md:col-span-2">
                          <FormLabel>Address</FormLabel>
                          <FormControl>
                            <Textarea
                              rows={1}
                              className="rounded-xl min-h-10 h-10"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="state"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>State</FormLabel>
                          <Select
                            value={field.value}
                            onValueChange={(state) => {
                              field.onChange(state);
                              form.setValue(
                                "city",
                                "",
                                { shouldDirty: true },
                              );
                            }}
                          >
                            <FormControl>
                              <SelectTrigger className="h-10">
                                <SelectValue placeholder="Select state" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {NIGERIAN_STATES.map(state => (
                                <SelectItem
                                  key={state}
                                  value={state}
                                >
                                  {state}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="city"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>City</FormLabel>
                          <Select
                            value={field.value}
                            onValueChange={field.onChange}
                            disabled={!selectedState}
                          >
                            <FormControl>
                              <SelectTrigger className="h-10">
                                <SelectValue placeholder={selectedState ? "Select city" : "Select state first"} />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {cityOptions.map(city => (
                                <SelectItem
                                  key={city}
                                  value={city}
                                >
                                  {city}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                )
              : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <FormField
                      control={form.control}
                      name="organizationName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel required>Organization Name</FormLabel>
                          <FormControl><Input {...field} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="contactEmail"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel required>Contact Email</FormLabel>
                          <FormControl>
                            <Input
                              type="email"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="billingEmail"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Billing Email</FormLabel>
                          <FormControl>
                            <Input
                              type="email"
                              placeholder="billing@company.com"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="phoneNumber"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Phone Number</FormLabel>
                          <FormControl><Input {...field} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="address"
                      render={({ field }) => (
                        <FormItem className="md:col-span-2">
                          <FormLabel>Address</FormLabel>
                          <FormControl>
                            <Textarea
                              rows={2}
                              className="rounded-xl"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                )}

            <div className="flex justify-end">
              <Button
                type="submit"
                variant="gradient"
                loading={updateMutation.isPending || updateProfileMutation.isPending}
                disabled={logoUploadMutation.isPending}
              >
                <Save className="h-4 w-4 mr-2" />
                Save Changes
              </Button>
            </div>
          </form>
        </Form>
      </div>

      <OrganizationAccountSecurityCard />

      <div className={CARD_CLASS}>
        <div className={CARD_HEADER_CLASS}>
          <h3 className={`${CARD_TITLE_CLASS} flex items-center gap-2`}>
            <Globe className="h-5 w-5 text-primary" />
            Display Preferences
          </h3>
          <p className="text-sm text-muted-foreground">Time and language defaults used for charts, tables, and reports.</p>
        </div>
        <div className="p-6 pt-0">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label
                htmlFor="defaultTimezone"
                required
              >
                Default Timezone
              </Label>
              <Select
                value={timezone}
                onValueChange={value => handleDisplayPreferenceChange(
                  "timezone",
                  value,
                )}
              >
                <SelectTrigger
                  id="defaultTimezone"
                  className="h-10 rounded-xl px-3.5"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TIMEZONE_OPTIONS.map(option => (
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
              <Label
                htmlFor="defaultLanguage"
                required
              >
                Default Language
              </Label>
              <Select
                value={language}
                onValueChange={value => handleDisplayPreferenceChange(
                  "language",
                  value,
                )}
              >
                <SelectTrigger
                  id="defaultLanguage"
                  className="h-10 rounded-xl px-3.5"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LANGUAGE_OPTIONS.map(option => (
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
          </div>
        </div>
      </div>
    </>
  );
}
