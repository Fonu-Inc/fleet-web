import type { InstallerProfile } from "@truckmoov/api/auth";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  NIGERIAN_STATES,
  useUpdateInstallerProfile,
} from "@truckmoov/api/auth";
import { Save } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";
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
import {
  citiesOf, lgasOf,
} from "@/shared/utils/locations";

// Mirrors UpdateInstallerProfileDto (TRU-FE-21).
const profileDetailsSchema = z.object({
  firstName: z.string().trim().min(
    1,
    "First name is required.",
  ).max(
    60,
    "Keep it under 60 characters.",
  ),
  lastName: z.string().trim().min(
    1,
    "Last name is required.",
  ).max(
    60,
    "Keep it under 60 characters.",
  ),
  phoneNumber: z
    .string()
    .trim()
    .min(
      1,
      "Phone number is required.",
    )
    .max(
      20,
      "Keep it under 20 characters.",
    )
    .regex(
      /^[^a-z]*$/i,
      "Phone number must not contain letters.",
    ),
  state: z.enum(
    NIGERIAN_STATES,
    { message: "Choose a state." },
  ),
  city: z.string().trim().min(
    1,
    "City is required.",
  ).max(
    80,
    "Keep it under 80 characters.",
  ),
});

type ProfileDetailsValues = z.infer<typeof profileDetailsSchema>;

export const PROFILE_DETAILS_FORM_ID = "installer-profile-details-form";

export function ProfileDetailsForm({ personal }: { personal: InstallerProfile["personal"] }) {
  const update = useUpdateInstallerProfile();

  const form = useForm<ProfileDetailsValues>({
    resolver: zodResolver(profileDetailsSchema),
    defaultValues: {
      firstName: personal.firstName,
      lastName: personal.lastName,
      phoneNumber: personal.phoneNumber,
      // ponytail: a null state starts empty; zod then asks for one on save.
      state: (personal.state ?? "") as ProfileDetailsValues["state"],
      city: personal.city ?? "",
    },
  });

  const state = form.watch("state");
  const city = form.watch("city");
  // The design's city list; a saved city from before it is kept as an option.
  const designCities = citiesOf(state ?? "");
  const cities = city && state && !designCities.includes(city)
    ? [
        city,
        ...designCities,
      ]
    : designCities;
  const listedLgas = lgasOf(
    state ?? "",
    city,
  );
  const [
    lgaChoice,
    setLgaChoice,
  ] = useState(personal.lga ?? "");
  // A saved LGA the list doesn't have stays an option while its city is unchanged.
  const lgas = lgaChoice && lgaChoice === personal.lga && city === personal.city && !listedLgas.includes(lgaChoice)
    ? [
        lgaChoice,
        ...listedLgas,
      ]
    : listedLgas;
  const lga = lgas.includes(lgaChoice) ? lgaChoice : "";

  function onSubmit(values: ProfileDetailsValues) {
    update.mutate(
      {
        data: {
          ...values,
          lga: lga || null,
        },
      },
      {
        onSuccess: () => toast.success("Profile saved."),
        onError: error => toast.error(error.message),
      },
    );
  }

  return (
    <Form {...form}>
      <form
        id={PROFILE_DETAILS_FORM_ID}
        onSubmit={form.handleSubmit(onSubmit)}
        className="space-y-4"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="firstName"
            render={({ field }) => (
              <FormItem className="space-y-1.5">
                <FormLabel required>First name</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="lastName"
            render={({ field }) => (
              <FormItem className="space-y-1.5">
                <FormLabel required>Last name</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="phoneNumber"
            render={({ field }) => (
              <FormItem className="space-y-1.5">
                <FormLabel required>Phone number</FormLabel>
                <FormControl>
                  <Input
                    type="tel"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          {/* The sign-in email — only the Platform Admin can change it. */}
          <div className="space-y-1.5">
            <Label htmlFor="installer-profile-email">Email address</Label>
            <Input
              id="installer-profile-email"
              type="email"
              value={personal.email}
              readOnly
              disabled
            />
          </div>
          <FormField
            control={form.control}
            name="state"
            render={({ field }) => (
              <FormItem className="space-y-1.5">
                <FormLabel required>State</FormLabel>
                <Select
                  name={field.name}
                  value={field.value}
                  onValueChange={(value) => {
                    if (value !== field.value) {
                      form.setValue(
                        "city",
                        "",
                      );
                      setLgaChoice("");
                    }
                    field.onChange(value);
                  }}
                >
                  <FormControl>
                    <SelectTrigger aria-label="State">
                      <SelectValue placeholder="Select state" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {NIGERIAN_STATES.map(s => (
                      <SelectItem
                        key={s}
                        value={s}
                      >
                        {s}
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
              <FormItem className="space-y-1.5">
                <FormLabel required>City / base location</FormLabel>
                <Select
                  name={field.name}
                  value={cities.includes(field.value) ? field.value : ""}
                  onValueChange={(value) => {
                    if (value !== field.value)
                      setLgaChoice("");
                    field.onChange(value);
                  }}
                  disabled={!state}
                >
                  <FormControl>
                    <SelectTrigger aria-label="City">
                      <SelectValue placeholder={state ? "Select city" : "Select state first"} />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {cities.map(c => (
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
          <div className="space-y-1.5">
            <Label htmlFor="installer-profile-lga">Local Government Area</Label>
            <Select
              value={lga}
              onValueChange={setLgaChoice}
              disabled={!city}
            >
              <SelectTrigger
                id="installer-profile-lga"
                aria-label="Local Government Area"
              >
                <SelectValue placeholder={city ? "Select local government area" : "Select city first"} />
              </SelectTrigger>
              <SelectContent>
                {lgas.map(l => (
                  <SelectItem
                    key={l}
                    value={l}
                  >
                    {l}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <Button
          type="submit"
          form={PROFILE_DETAILS_FORM_ID}
          loading={update.isPending}
          className="gap-2"
        >
          <Save className="h-4 w-4" />
          Save changes
        </Button>
      </form>
    </Form>
  );
}
