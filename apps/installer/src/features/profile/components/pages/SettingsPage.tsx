import type { UseQueryResult } from "@tanstack/react-query";
import type {
  InstallerProfile, SessionTimeoutMinutes,
} from "@truckmoov/api/auth";
import type { TwoFactorDialogMode } from "@truckmoov/reusables/components/auth/TwoFactorDialog";
import type {
  ElementType, ReactNode,
} from "react";
import { useQuery } from "@tanstack/react-query";
import {
  SESSION_TIMEOUT_MINUTES,
  useInstallerDisplayPreferences,
  useInstallerNotificationPreferences,
  useInstallerProfile,
  useInstallerWorkPreferences,
  useRemoveInstallerProfilePhoto,
  useTwoFactor,
  useUpdateInstallerDisplayPreferences,
  useUploadInstallerProfilePhoto,
} from "@truckmoov/api/auth";
import { installerPasskeysQueryOptions } from "@truckmoov/api/auth/installer-passkeys";
import { TwoFactorDialog } from "@truckmoov/reusables/components/auth/TwoFactorDialog";
import {
  Bell,
  Globe,
  Shield,
  Upload,
  User,
  Wrench,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useSearchParams } from "react-router";
import { toast } from "sonner";
import { QueryState } from "@/components/QueryState";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/shadcn/avatar";
import { Button } from "@/components/shadcn/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn/select";
import { Skeleton } from "@/components/shadcn/skeleton";
import { Switch } from "@/components/shadcn/switch";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/shadcn/tabs";
import { canUsePasskeys } from "@/features/auth/utils/passkey";
import { PageTitle } from "@/shared/components/layout/PageTitle";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/Card";
import { useOnboardingStore } from "@/shared/stores/onboardingStore";
import {
  dayLabel, slotLabel,
} from "@/shared/utils/workSchedule";
import { DisplayPreferencesForm } from "../forms/DisplayPreferencesForm";
import { NotificationPreferencesForm } from "../forms/NotificationPreferencesForm";
import { PasswordForm } from "../forms/PasswordForm";
import { ProfileDetailsForm } from "../forms/ProfileDetailsForm";
import { PasskeysCard } from "../ui/PasskeysCard";

const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

function timeoutLabel(minutes: number) {
  return minutes < 60 ? `${minutes} minutes` : `${minutes / 60} hour${minutes === 60 ? "" : "s"}`;
}

type SettingsTab = "profile" | "notifications" | "work";

/** The design's in-page heading for each tab. */
const TAB_TITLES: Record<SettingsTab, [string, string]> = {
  profile: [
    "Profile",
    "Manage your personal details and profile picture.",
  ],
  notifications: [
    "Notification Settings",
    "Choose how and when you are notified about installation jobs.",
  ],
  work: [
    "Work Preferences",
    "See the working days and time slots your device partner set.",
  ],
};

const TRIGGER = "gap-2 rounded-lg px-3.5";

/** Settings: Profile / Notification Settings / Work Preferences, switched by `?tab=` like the design. */
export default function SettingsPage() {
  const profile = useInstallerProfile();
  const display = useInstallerDisplayPreferences();
  const notifications = useInstallerNotificationPreferences();
  const work = useInstallerWorkPreferences();
  const [
    params,
    setParams,
  ] = useSearchParams();
  const tabParam = params.get("tab");
  const tab: SettingsTab = tabParam === "notifications" || tabParam === "work" ? tabParam : "profile";
  const markStep = useOnboardingStore(s => s.markStep);

  // Opening Work Preferences or Notification Settings ticks that Get Started step.
  useEffect(
    () => {
      if (tab !== "profile")
        markStep(tab);
    },
    [
      tab,
      markStep,
    ],
  );

  return (
    <Tabs
      value={tab}
      onValueChange={v => setParams(
        v === "profile" ? {} : { tab: v },
        { replace: true },
      )}
      className="space-y-6"
    >
      <TabsList className="mx-auto flex h-auto w-fit max-w-full flex-wrap justify-center gap-1 rounded-xl">
        <TabsTrigger
          value="profile"
          className={TRIGGER}
        >
          <User className="h-4 w-4" />
          {" "}
          Profile
        </TabsTrigger>
        <TabsTrigger
          value="notifications"
          className={TRIGGER}
        >
          <Bell className="h-4 w-4" />
          {" "}
          Notification Settings
        </TabsTrigger>
        <TabsTrigger
          value="work"
          className={TRIGGER}
        >
          <Wrench className="h-4 w-4" />
          {" "}
          Work Preferences
        </TabsTrigger>
      </TabsList>

      <PageTitle
        title={TAB_TITLES[tab][0]}
        description={TAB_TITLES[tab][1]}
      />

      <TabsContent
        value="profile"
        className="space-y-6"
      >
        <Loaded query={profile}>
          {({ data }) => (
            <>
              <PhotoCard personal={data.personal} />
              <Section
                title="Personal Details"
                description="Your name and contact information."
              >
                <ProfileDetailsForm personal={data.personal} />
              </Section>
            </>
          )}
        </Loaded>
        <AccountSecurity />
        <Section
          icon={Globe}
          title="Display Preferences"
          description="Time and language defaults used for charts, tables, and reports."
        >
          <Loaded query={display}>
            {({ data }) => <DisplayPreferencesForm preferences={data} />}
          </Loaded>
        </Section>
      </TabsContent>

      <TabsContent
        value="notifications"
        className="space-y-6"
      >
        <Section
          title="Job Notifications"
          description="Choose what you want to be alerted about."
        >
          <Loaded query={notifications}>
            {({ data }) => <NotificationPreferencesForm preferences={data} />}
          </Loaded>
        </Section>
      </TabsContent>

      <TabsContent
        value="work"
        className="space-y-6"
      >
        <Section
          title="Working Days and Time Slots"
          description="Set by your device partner. Contact them to change these."
        >
          <Loaded query={work}>
            {({ data }) => (
              <dl className="grid gap-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-muted-foreground">Working days</dt>
                  <dd className="font-medium">{data.workingDays.map(dayLabel).join(", ") || "-"}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Time slots</dt>
                  <dd className="font-medium">{data.timeSlots.map(slotLabel).join(", ") || "-"}</dd>
                </div>
              </dl>
            )}
          </Loaded>
        </Section>
      </TabsContent>
    </Tabs>
  );
}

/** Skeleton while loading, the error on a failed first load, the children once the data is in (a failed refresh keeps them). */
function Loaded<T>({
  query, children,
}: {
  query: UseQueryResult<T, { message: string }>;
  children: (data: T) => ReactNode;
}) {
  return (
    <QueryState
      query={{
        isLoading: query.isLoading,
        isError: query.isLoadingError,
        error: query.error,
        refetch: query.refetch,
      }}
      skeleton={<Skeleton className="h-40 w-full rounded-2xl" />}
    >
      {query.data && children(query.data)}
    </QueryState>
  );
}

function Section({
  icon: Icon, title, description, contentClassName, children,
}: {
  icon?: ElementType;
  title: string;
  description: string;
  contentClassName?: string;
  children: ReactNode;
}) {
  return (
    <Card className="surface-sleek rounded-2xl">
      <CardHeader>
        <CardTitle className={Icon ? "flex items-center gap-2" : undefined}>
          {Icon && <Icon className="h-5 w-5 text-primary" />}
          {title}
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className={contentClassName}>{children}</CardContent>
    </Card>
  );
}

function Row({
  title, description, children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col justify-between gap-3 rounded-xl border p-4 sm:flex-row sm:items-center">
      <div>
        <p className="text-sm font-medium">{title}</p>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

/**
 * Passkeys, two-factor and password open their real flows in a dialog; the rows only
 * summarise them, as on appdemo.
 */
function AccountSecurity() {
  const twoFactor = useTwoFactor();
  const enrolled = !!twoFactor.data?.data.enrolled;
  const lockedOn = enrolled && !!twoFactor.data?.data.requiredByPlatform;
  const passkeysShown = canUsePasskeys();
  // Also on a phone, where they are not listed: turning two-factor off says what is left.
  const hasPasskey = !!useQuery(installerPasskeysQueryOptions()).data?.length;
  const [
    twoFactorMode,
    setTwoFactorMode,
  ] = useState<TwoFactorDialogMode | null>(null);
  const closeTwoFactor = useCallback(
    () => setTwoFactorMode(null),
    [],
  );
  const [
    dialog,
    setDialog,
  ] = useState<"password" | null>(null);
  const display = useInstallerDisplayPreferences();
  const updateDisplay = useUpdateInstallerDisplayPreferences();
  const sessionTimeout = display.data?.data.sessionTimeoutMinutes;

  const saveTimeout = (value: string) => updateDisplay.mutate(
    { data: { sessionTimeoutMinutes: Number(value) as SessionTimeoutMinutes } },
    {
      onSuccess: () => toast.success(`You will be signed out after ${timeoutLabel(Number(value))} without activity.`),
      onError: error => toast.error(error.message),
    },
  );

  return (
    <Section
      icon={Shield}
      title="Account & Security"
      description={passkeysShown && !twoFactor.data?.data.requiredByPlatform
        ? "Passkeys and two-factor are optional. Use either one, or have both and choose when you sign in."
        : "Manage sign-in protection and account access."}
      contentClassName="space-y-4"
    >
      {passkeysShown && <PasskeysCard hasAuthenticator={enrolled} />}
      <Row
        title="Two-Factor Authentication"
        description={passkeysShown ? "After your password, enter a code from an authenticator app." : "Asks for a code when you sign in with your password."}
      >
        <Switch
          checked={enrolled}
          disabled={!twoFactor.data || lockedOn}
          title={lockedOn ? "The platform requires two-factor, so it can't be turned off." : undefined}
          onCheckedChange={on => setTwoFactorMode(on ? "enable" : "disable")}
          aria-label="Two-Factor Authentication"
        />
      </Row>
      <Row
        title="Portal Session Timeout"
        description="Automatically sign out after a period of inactivity."
      >
        <Select
          value={sessionTimeout ? String(sessionTimeout) : undefined}
          onValueChange={saveTimeout}
          disabled={!sessionTimeout || updateDisplay.isPending}
        >
          <SelectTrigger className="w-[150px]">
            <SelectValue placeholder={display.isError ? "Unavailable" : "Loading…"} />
          </SelectTrigger>
          <SelectContent>
            {SESSION_TIMEOUT_MINUTES.map(m => (
              <SelectItem
                key={m}
                value={String(m)}
              >
                {timeoutLabel(m)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Row>
      <Row
        title="Change Password"
        description="Update the password used to sign in to your account."
      >
        <Button
          variant="outline"
          onClick={() => setDialog("password")}
        >
          Change Password
        </Button>
      </Row>

      <TwoFactorDialog
        mode={twoFactorMode}
        onClose={closeTwoFactor}
        hasPasskey={hasPasskey}
      />

      <Dialog
        open={dialog === "password"}
        onOpenChange={o => !o && setDialog(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Change Password</DialogTitle>
            <DialogDescription>Confirm your current password, then choose a new password.</DialogDescription>
          </DialogHeader>
          <PasswordForm onDone={() => setDialog(null)} />
        </DialogContent>
      </Dialog>
    </Section>
  );
}

function PhotoCard({ personal }: { personal: InstallerProfile["personal"] }) {
  const upload = useUploadInstallerProfilePhoto();
  const remove = useRemoveInstallerProfilePhoto();
  const fileRef = useRef<HTMLInputElement>(null);
  const initials = `${personal.firstName[0] ?? ""}${personal.lastName[0] ?? ""}`.toUpperCase() || "IN";

  const pick = (file?: File) => {
    if (fileRef.current)
      fileRef.current.value = "";
    if (!file)
      return;
    if (![
      "image/jpeg",
      "image/png",
    ].includes(file.type)) {
      toast.error("Choose a JPG or PNG image.");
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      toast.error("The photo must be 2 MB or smaller.");
      return;
    }
    upload.mutate(
      { file },
      {
        onSuccess: () => toast.success("Profile picture updated."),
        onError: error => toast.error(error.message),
      },
    );
  };

  return (
    <Section
      title="Profile Picture"
      description="Shown to customers on installation jobs."
      contentClassName="flex flex-wrap items-center gap-6"
    >
      <Avatar className="h-20 w-20">
        {personal.photoUrl
          ? (
              <AvatarImage
                src={personal.photoUrl}
                alt={`${personal.firstName} ${personal.lastName}`.trim()}
              />
            )
          : null}
        <AvatarFallback className="bg-gradient-to-br from-primary to-accent text-xl">
          {initials}
        </AvatarFallback>
      </Avatar>
      <div className="space-y-2">
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png"
          className="hidden"
          onChange={e => pick(e.target.files?.[0])}
        />
        <Button
          variant="outline"
          onClick={() => fileRef.current?.click()}
          loading={upload.isPending}
          className="gap-2"
        >
          <Upload className="h-4 w-4" />
          {" "}
          Upload photo
        </Button>
        {personal.photoUrl
          ? (
              <Button
                variant="ghost"
                className="ml-2"
                loading={remove.isPending}
                onClick={() => remove.mutate(
                  undefined,
                  {
                    onSuccess: () => toast.success("Profile picture removed."),
                    onError: error => toast.error(error.message),
                  },
                )}
              >
                Remove
              </Button>
            )
          : null}
        <p className="text-xs text-muted-foreground">JPG or PNG, up to 2MB.</p>
      </div>
    </Section>
  );
}
