# API Layer

All backend communication lives in `packages/api` (`@truckmoov/api`). Apps never call the backend directly — they import from this package.

## Environment

Apps that import from `@truckmoov/api` must define the backend origin in their environment:

| App | Variable |
|---|---|
| Vite apps (`main`, `admin`, `installer`) | `VITE_BACKEND_URL` |
| Next.js landing page | `NEXT_PUBLIC_BACKEND_URL` |

`packages/api/src/lib/env.ts` is the only file that reads the backend URL. It exports:

- `BACKEND_URL`: `import.meta.env.VITE_BACKEND_URL`, otherwise
  `process.env.NEXT_PUBLIC_BACKEND_URL`, otherwise `""`.
- `IS_DEV`
- `requireBackendUrl()`

`axios-instance.ts`, `onboarding-instance.ts` and `realtime-socket.ts` import from it.
Next inlines `NEXT_PUBLIC_*` values only where it sees the literal
`process.env.NEXT_PUBLIC_BACKEND_URL` expression, so that read must stay spelled out. If the
value is missing, the first request throws:

```text
[truckmoov/api] Backend URL is not set. Add VITE_BACKEND_URL (Vite apps) or NEXT_PUBLIC_BACKEND_URL (landing page) to your .env file.
```

Example app `.env` values:

```sh
VITE_BACKEND_URL="your value"          # apps/main, apps/admin, apps/installer
NEXT_PUBLIC_BACKEND_URL="your value"   # apps/landing-page
```

Use a local backend URL for development when needed.

## Package structure

```text
packages/api/src/
├── lib/
│   ├── auth-store.ts          — zustand session store (accessToken, refreshToken, user, setSession, logout)
│   ├── axios-instance.ts      — axios instance with token injection and 401-refresh interceptors
│   ├── env.ts                 — BACKEND_URL / IS_DEV / requireBackendUrl (Vite or Next env)
│   ├── http-errors.ts         — shared isServerErrorResponse + normalizeError helpers
│   ├── onboarding-instance.ts — axios instance for the public onboarding-applications flow (X-Application-Token)
│   └── query-client.ts        — shared QueryClient singleton
└── [service-name]/
    ├── types.ts
    ├── requests.ts
    └── index.ts
```

## Available import paths

```ts
import { useAuthStore }                   from "@truckmoov/api/lib/auth-store"
import { axiosInstance }                  from "@truckmoov/api/lib/axios-instance"
import { onboardingInstance,
         setOnboardingToken,
         getOnboardingToken }             from "@truckmoov/api/lib/onboarding-instance"
import { queryClient }                    from "@truckmoov/api/lib/query-client"
import type { ServerResponse, ServerErrorResponse } from "@truckmoov/api/lib/types"
import { ... }                            from "@truckmoov/api/auth"
import { ... }                            from "@truckmoov/api/fleet"
import { ... }                            from "@truckmoov/api/dispatch"
import { ... }                            from "@truckmoov/api/tracking"
import { ... }                            from "@truckmoov/api/notification"
import { ... }                            from "@truckmoov/api/console"
import { ... }                            from "@truckmoov/api/auth/device-partner"
import { ... }                            from "@truckmoov/api/auth/installer-kyc"
import { ... }                            from "@truckmoov/api/auth/platform-usage"
```

`auth/device-partner`, `auth/installer-kyc` and `auth/platform-usage` are named exports in `packages/api/package.json`,
not `*/index.ts` modules, so they are imported by their full path.

Both apps resolve these through two wildcard `paths` entries in
`tsconfig.app.json`, so a new service needs no per-module entry:

```json
"@truckmoov/api/lib/*": ["../../packages/api/src/lib/*.ts"],
"@truckmoov/api/*":     ["../../packages/api/src/*/index.ts"]
```

## Keeping types in sync with the server

The service types are hand-written against the published OpenAPI documents:

| Service | Swagger UI | OpenAPI JSON |
|---|---|---|
| auth | [/docs/auth](https://dev-api.truckmoov.com/docs/auth) | `/openapi/auth.json` |
| fleet | [/docs/fleet](https://dev-api.truckmoov.com/docs/fleet) | `/openapi/fleet.json` |
| dispatch | [/docs/dispatch](https://dev-api.truckmoov.com/docs/dispatch) | `/openapi/dispatch.json` |
| tracking | [/docs/tracking](https://dev-api.truckmoov.com/docs/tracking) | `/openapi/tracking.json` |
| notification | [/docs/notification](https://dev-api.truckmoov.com/docs/notification) | `/openapi/notification.json` |
| console | [/docs/console](https://dev-api.truckmoov.com/docs/console) | `/openapi/console.json` |

All served from `https://dev-api.truckmoov.com`.

Three conventions fall out of those documents:

- **Envelope.** Every service wraps responses in `ServerResponse<T>` (tracking too, since
  2026-10-01), except `POST /notify/messages/send` and
  `POST /notify/messages/retry/{id}` — those return the record unwrapped. Type
  them as bare payloads, not `ServerResponse<T>`.
- **Casing.** Several `notification` and `dispatch` bodies accept both a
  snake_case and a camelCase spelling of the same field. Only the canonical
  (documented-required) form is typed — adding both doubles every payload type
  for no gain.
- **Route groups and service prefixes.** `auth` is split into groups that are
  *not* all mounted under the service name. In `auth`
  only the `Auth` group keeps it (`/auth/login`, `/auth/me`, `/auth/invite`,
  …) and the platform-admin group (`/auth/system/...`) keep it — the rest sit
  at the root for some groups, such as `/profile`, `/organization`, and `/onboarding`.
  SIM and data-bundle routes are mounted at `/auth/sims` and `/auth/data-bundles`.
  Every fleet route remains under
  `/fleet`, including `/fleet/vehicles`, `/fleet/devices`, `/fleet/drivers`,
  and `/fleet/webhooks/health`.
  `dispatch`, `notification` and `tracking` still prefix everything. Keep
  each service's routes in its own `src/[service]/` folder regardless, and do
  not re-add a prefix the document does not show.

Endpoints deliberately left out of this package, because a browser client is not
the caller: liveness/readiness probes (`/health`, `/ready`, `/metrics`,
`/test-sentry`), device-side telemetry ingest (`/tracking/ingest*`), provider
webhooks (Paystack, Meta/WhatsApp), the SSE bridge
(`/onboarding/payment/events` — not an Axios call), and pure aliases of routes already covered (`GET /fuel/transactions`,
`PUT /dispatch/jobs/{jobId}`).

Deliberate simplifications and fields kept despite being absent from the current
spec are marked with a `ponytail:` comment naming what to do about them.

## Realtime socket

`packages/api/src/lib/realtime-socket.ts` (`@truckmoov/api/lib/realtime-socket`) owns the one
socket.io connection to the realtime gateway (`/realtime/socket.io` on the
`VITE_BACKEND_URL` origin). It is server-to-client only: the room comes from the token's
verified claim, so there is nothing to join or emit.

- **Auth** goes in the handshake `auth: { token }` frame, never the query string (query strings
  land in proxy logs). It is a callback, so each (re)connect sends the current token.
- **Shared and reference-counted.** `acquireRealtimeSocket()` opens it on first use and returns
  `{ socket, release }`; the last `release()` removes every listener, disconnects and drops the
  auth-store subscription. Never call `io()` anywhere else.
- **Token changes** reconnect with the new token; **logout** disconnects.
- **`refused`** (`origin_not_allowed` | `capacity_reached` | `unauthenticated`) is followed by a
  server disconnect, which socket.io does not retry. On `unauthenticated` the module makes one
  authed request so the axios 401 → `/auth/refresh` flow runs; the new token reconnects.

In components use the app hooks (`apps/main/src/features/map/hooks/useRealtime.ts`):
`useRealtimeEvent(event, handler)` — one listener per mount, removed with `socket.off` and a
`release()` on unmount — and `useRealtimeStatus()` for the indicator. In dev,
`window.__realtimeDebug(event)` reports `{ refCount, connected, listeners }` for checking cleanup.

## Platform WhatsApp connector

The platform number lives under the system tenant and is set up on `/whatsapp`
(`PlatformWhatsAppSetup`). `POST /notify/system/whatsapp/settings` takes the embedded-signup
`code` and, optionally, `phone_number_id`, `business_account_id` and `coexistence`; the server
exchanges the code, checks the token owns the account, subscribes webhooks, registers the number
(it generates and keeps the two-step PIN, never returned) and answers with the account plus a
`steps` checklist (`token`, `profile`, `subscribed`, `registered`, each `ok` / `failed` / `skipped`).
Reads (`GET .../settings`) refresh the number's quality, status and token health from Meta at most
once a minute; `?refresh=true` forces it. `POST .../settings/{refresh|resubscribe|register}` retry a
step, `DELETE .../settings/{phone}?deregister=true` unsubscribes webhooks and optionally releases the
number. Templates: `GET|POST .../templates`, `DELETE .../templates/{name}`. Starting or reopening a
conversation is `POST .../outreach` (an approved template to a phone or a locked conversation).

## Auth session

Accounts are per identity: one email can have a tenant account (main), a
platform account (admin), an installer account and a device partner account,
each with its own password. Installers and partners share the installer app but
sign in separately: installers at `/auth`, partners at `/partner/auth`
(`installerLogin` sends `account: 'partner'`), and partner email links carry
`account=partner` so their pages lead back to the partner sign-in. Each login checks only its own app's account, and an
invite or signup is refused only when the email already has an account, or a
pending invite, in that same app. Calls that take an email without a session
(`forgotPassword`, `resendVerification`) send `portal` (`tenant`, `admin`,
`installer` or `partner`) so only that account is touched.

The customer sign-in (`apps/main` `/auth`) has the design's Email / MTN Number tabs
(`?method=mtn` selects the second). The MTN Number flow follows the design: Continue validates the
number (`normalizeMtnNumber` in `shared/utils/mtnNumber.ts`), opens the "Check your messages" OTP
dialog (`features/auth/components/ui/MtnOtpDialog.tsx`) and asks for a code; Sign In sends the
6-digit code and handles the result like the email form (two-factor step, account type disabled,
post-login redirect). The API has no phone sign-in yet, so the calls it makes are **provisional**
(`ponytail:` in `packages/api/src/auth/requests.ts`): `POST /auth/login/mtn/send` `{ msisdn }`
(optional `resendAfterSeconds` replaces the design's 30-second resend wait) and
`POST /auth/login/mtn` `{ msisdn, code }` returning the same body as `POST /auth/login`. `msisdn`
is `234XXXXXXXXXX`. Until the backend ships them, Continue opens the dialog and shows the API's
error. When it does, fix the paths and fields in `requests.ts` / `types.ts` only.

The shared auth session is managed by a zustand store persisted to `localStorage` under the key `truckmoov_auth`.

```ts
import { useAuthStore } from "@truckmoov/api/lib/auth-store"

// Inside a React component
const { user, logout } = useAuthStore()

// Outside React (e.g. in mutation callbacks)
const { accessToken } = useAuthStore.getState()
```

### Store shape

| Field | Type | Description |
|-------|------|-------------|
| `accessToken` | `string \| null` | JWT access token |
| `refreshToken` | `string \| null` | Refresh token |
| `user` | `AuthUser \| null` | `{ id, email, role, tenantId }` |
| `setSession(session)` | action | Stores tokens and user after a successful login |
| `logout()` | action | Clears all session state from the store and localStorage |

### Token injection

The axios instance automatically reads `accessToken` from the store and adds `Authorization: Bearer {token}` to every outgoing request. No manual header management is needed.

### Automatic token refresh

When a request returns 401 the axios instance:
1. Calls `POST /auth/refresh` with the stored `refreshToken` (using a separate bare axios instance to avoid interceptor loops)
2. Stores the new session via `setSession`
3. Retries the original request with the new token

Concurrent 401 responses are queued and replayed once the single refresh resolves. If the refresh itself fails, `logout()` is called and all queued requests reject with `{ error: 'TOKEN_REFRESH_FAILED', statusCode: 401 }`.

Before sending, the request interceptor also refreshes ahead of time: if the access token is a JWT that has expired or expires within 30 s, it awaits one shared `/auth/refresh` and then attaches the new token, so first-paint queries do not each log a red 401. Opaque tokens and a failed proactive refresh fall through to the 401 flow above. The sign-in, refresh and logout calls never trigger it.

### Installer job mutations

In `auth/index.ts`, `jobMutationHandlers` (accept, start, complete, report issue) writes the answer into the job cache and invalidates the dashboard, bell and job list, because the job moved between them. `jobEditHandlers` (checklist tick, notes, evidence removal, device verification start) only writes the answer into the job cache, and invalidates just that job on a 409. Use it for any edit that changes nothing outside the job. `useSetInstallerChecklistItem` is also optimistic: it flips the box in the cache, runs in order (`scope`), and restores the snapshot on error. Device verification status is read from the job's `units[].device.verificationStatus` and from `useInstallerDeviceVerification` (`GET /fleet/installer/devices/verification`), which the job page polls every 5 s while a device is waiting.

### Is the installer free on an offer's day

`useInstallerBookedJobs(from, to)` lists the installer's accepted, unfinished jobs between two Lagos days, every page of them. Screens use it through `useBookedJobs(offers)` in the installer app, which makes one request for all the offers shown and returns undefined while the answer is not known (loading or failed), so `DayNote` shows nothing instead of a wrong "You are free that day". An offer nobody accepted also goes `overdue`; its null `siteContactPhone` tells it apart, and it does not count.

A rejected offer takes one `reason` text of 3 to 500 characters: `RejectOfferForm` sends the picked reason, or `"{reason}. {note}"`.

### Tenant support tickets

Tenant-facing support uses the auth service through `@truckmoov/api/auth`:

- `getSupportTicketsQueryOptions({ params })` calls `GET /auth/support-tickets`; `search`, `status`, `category`, and `priority` are server-side filters. The response data is `{ tickets, countsByStatus, total }`.
- `getSupportTicketQueryOptions(id)` calls `GET /auth/support-tickets/{id}` when the ticket detail dialog opens. The response data is `{ ticket, messages, attachments }`.
- `useCreateSupportTicket()` calls `POST /auth/support-tickets`.
- `useAttachSupportTicketFiles()` posts one or more files to `POST /auth/support-tickets/{id}/attachments` as multipart fields named `files`.

The attachment endpoint accepts images, PDF, DOC/DOCX, TXT, CSV, XLS/XLSX up to 10 MB per file. Create the ticket first, then use the returned ticket id for its attachments.

### Tenant settings (users, audit log, storage, password)

- **Pending invites** come back from `GET /auth/organization/users` with `userId: null` and an
  `inviteId`. Remove on such a row is `useRevokePendingInvite()` (`DELETE /auth/organization/invites/{id}`,
  the link stops working); Edit changes only its role (`useUpdatePendingInvite()`, `PATCH` same path).
  There is no account to disable until they accept.
- **Audit log** (`AuditLogPanel`) reads `GET /auth/activity-log/events` (`search`, `verb`
  create | update | delete, `entityType`, `from` / `to`, `page`, `limit`), which returns
  `{ items, total, counts, categories }` for the filters across every page. Generate Report downloads
  `GET /auth/activity-log/report` (same filters plus `timezone`) as a readable CSV.
- **Storage** (`StoragePanel`): `GET /auth/storage/usage` returns `categories` (pod, waybill, compliance,
  kyc, other) whose bytes add up to `usedBytes`; the panel no longer calls fleet itself.
- **Change password**: `useChangePassword()` (`POST /auth/profile/change-password`) stores the new session;
  every other session ends. A wrong current password is a 400 with `field: "currentPassword"`.
- Server CSV exports meant for people (audit report, support tickets) take `timezone: browserTimeZone()`.

### Installer settings

The installer Settings page (TRU-FE-21) uses `@truckmoov/api/auth` hooks for
`/auth/installer/profile`, `/profile/photo`, `/password` and `/preferences/{display,notifications,work}`.
Every PATCH answers with the whole record, which is written straight into the query cache.
`/preferences/work` is read-only: the device partner sets the working days and time slots.

- `useChangeInstallerPassword()` calls `setSession` on success: the server ends every earlier
  session (the old refresh token stops working) and returns a new token pair.
- `useUpdateInstallerDisplayPreferences()` updates the `installerDisplayPreferences` cache that
  every installer page reads its time zone from.
- Two-factor (`/auth/two-factor*`) is shared with the tenant app: `enrol` returns the secret and
  otpauth URI once, `enrol/confirm` returns the recovery codes once.

### Installer job route

`useInstallerJobRoute()` (`POST /auth/installer/jobs/:id/route` with the installer's `latitude` and
`longitude`) answers with the road line (polyline, precision 6: `decodePolyline` in
`@truckmoov/app-core/geo/polyline`), distance, driving time without traffic and `turns`.

- Only accepted, unfinished jobs have a route. A 422 carries `code`: `job_position_missing` or `no_route`.
- 6 quick requests, then one every 10 seconds (429). Ask on a button press, never on every location update.
- `useStartOnArrival` (installer app) calls `POST …/start` by itself for an `en_route` job once two
  good positions, 10 seconds apart, put the installer at the site. A start cannot be undone, so keep
  its rules in `features/jobs/utils/arrival.ts` the same as the mobile app's, and never retry it.
- The position is personal: send it only in this body, and never store, log or put it in a URL.

### Installer notifications & support (TRU-FE-22)

- `useInstallerNotifications(limit?)` — `GET /auth/installer/notifications`, newest first with
  `unreadCount`. The header bell and `/notifications` both read the first page (no `limit`, as in the
  design app's scrolling bell list) and share the `installerNotifications` prefix key, so `useMarkInstallerNotificationRead()` and
  `useMarkAllInstallerNotificationsRead()` refresh all three.
- `useCreateInstallerSupportTicket()` — `POST /auth/installer/support/tickets`. `category` is the
  same enum as `INSTALLER_ISSUE_TYPES`; `issueCode` is required when the category has chips
  (from `GET /auth/installer/options`); `callbackPhone` is required: the category form lets the
  installer change it for that ticket only, Log Ticket sends the profile's.
- `useInstallerSupportTickets(query?)` / `useInstallerSupportTicket(id)` — list with counts, and the
  read-only detail with its related job and attachments. `getInstallerSupportTicketAttachmentLink()`
  is a plain request: the link is short-lived, so fetch it on click.
- Every ticket status change arrives as a notification.

Swagger documents no response bodies for these routes; the ticket shapes in `types.ts` are marked
`ponytail:` until confirmed against dev.

### Two-factor sign-in (TRU-FE-23)

Every portal's password step (`useLogin`, `useSystemLogin`, `useInstallerLogin`) answers with a
session **or** a challenge; check with `isTwoFactorChallenge(res.data)`. The hooks store a session
only, never a challenge. The code goes to the same portal's two-factor route (`useLoginTwoFactor`,
`useSystemLoginTwoFactor`, `useInstallerLoginTwoFactor`), which stores the session.

- A challenge lasts five minutes and works once, on the portal that issued it. 401 "This sign-in
  has expired; start again" means back to the password step; 401 "That code is not valid" means retry.
- After three wrong codes the account's code checks answer **429 with `retryAfterSeconds`**, even
  for a correct code — count down, then retry with the same challenge. The per-IP limit is also a
  429 but has **no** `retryAfterSeconds`; that field is how the two differ (`cooldownSeconds()`).
- Admin only: when the platform requires two-factor, an admin without it gets `step: "enrolment"`
  with `enrolment { secret, otpauthUri }`; the first code goes to `/auth/system/login/two-factor`,
  which also returns `recoveryCodes`.

The UI is shared from `packages/reusables/src/components/auth/`: `TwoFactorCodeForm` (sign-in code
step, with the cooldown countdown), `TwoFactorDialog` (setup and removal, opened by the two-factor switch
in every portal's settings: QR via `qrcode.react`, recovery codes gated behind copy or download),
`TwoFactorSetupCard` (the customer app's `/settings/security` page, which opens the same dialog) and
`TwoFactorEnrolmentStep` (admin first enrolment). On phones and tablets (`isTouchDevice()`) a link that opens the
authenticator app takes the place of the QR. Each app passes its own portal's mutation as `verify`. `packages/reusables` pins `react`/`react-dom` 18 as
devDependencies so its peers don't resolve to the landing page's React 19.

### Installer passkeys

`@truckmoov/api/auth/installer-passkeys`. Email and password always come first; then a passkey, an
authenticator code or a recovery code confirms. Passkeys and the authenticator are optional, independent
and share one set of recovery codes. Installers only: not device partners, customers or admins.

- The installer challenge adds `methods` (`passkey`, `authenticator`, `recovery_code`) and, with a passkey,
  `passkey`: the request options for the browser. `ConfirmSignIn` picks the step: only a passkey opens the
  browser's window at once, both show the choice, only the authenticator shows the code form.
  `recovery_code` is missing once every code is used, so its links go too.
- `useInstallerLoginPasskey()` stores the session. 401 with code `sign_in_expired` means back to the password;
  any other 401 can be tried again, or finished with a code, on the same challenge.
- `useAddPasskey()` (installer app) runs the whole "add" flow: start without a password, ask for it on 422
  `password_required`, create, save. `recoveryCodes` (also from `useConfirmTwoFactor()`) is empty when the
  account already has codes: show the codes step only when there are some.
- `canUsePasskeys()` hides them on phones and tablets and in browsers without the passkey JSON helpers.
- `SaferSignInOffer` opens after a sign-in that needed only the password (`offerSaferSignIn` in the router
  state). "Not now" hides it on that computer for 30 days.
- A passkey belongs to the portal's own host, so against dev-api a browser refuses it on localhost.

### Jobs page (`/jobs`)

`apps/main/src/features/jobs/` — behaviour verified against dev, where it differs from the spec:

- Every job response carries `assigned_driver_name` / `assigned_vehicle_reg` / `_make` / `_model`
  (null when unassigned or fleet can't be read). The page shows the driver name from the job;
  plates fall back to `useVehicles()` by id.
- `POST /dispatch/jobs/{id}/assign` takes `driver_id`, `vehicle_id` or both (400 if neither).
  The side not sent keeps its current value; a vehicle alone leaves the job's status unchanged.
  The page sends only the side that was picked.
- Ranking comes from `GET /fleet/dispatch/recommend-drivers` and `/recommend-vehicles` (`score`,
  `reasons`, `distanceKm`). Vehicles on an active job or in maintenance are returned ranked low.
  Driver ranks also carry `phone`, `behaviorScore` and `completedTrips`; both take
  `requiredWeightKg` and `requiredVolumeM3`, and `vehicleType` is the fleet class (`truck` / `van` /
  `trailer`) mapped from the job's body type by `fleetVehicleClass`.
- Weights are **kg** everywhere (`cargoWeight`, `load_weight_kg`, `weight_from` / `weight_to`).
  The filter slider is tonnes, so `toJobsQueryParams` multiplies by 1000. The form's quantity goes
  where its unit says (`cargoMeasures`): kg/tons/lbs to `load_weight_kg`, cbm to `load_volume_m3`,
  pallets/boxes to `cargo.packages_count`.
- The deadline filter sends `deadline_from` / `deadline_to` (RFC 3339 instants) for the picked day in
  the viewer's time zone; the plain `deadline` date matches the UTC day.
- `PATCH /dispatch/jobs/{id}` is a partial update; `stops`, when sent, replaces the list and
  `deadline: ""` clears it. The edit form still sends the full body.

### Fleet page (`/fleet/*`)

`apps/main/src/features/fleet/` — tabs are NavLinks (`utils/fleetNav.ts`), one route each.

- **Trips** (`/fleet/schedules`) is built from `GET /dispatch/jobs` plus `useVehicles()` /
  `useDrivers()` for names; progress follows the dispatch status (en-route 25 → delivered 100).
- **Maintenance** (`/fleet/maintenance`) holds the records table and, below it, the
  Maintenance Profiles section (`MaintenanceProfilesTab`): edit is `PATCH /fleet/maintenance/profiles/:id`
  (partial), delete is `DELETE` on the same path.
- **Fuel** transactions are edited with `PATCH /fleet/fuel/:id` and soft-deleted with `DELETE /fleet/fuel/:id`
  (enterprise admin and owner operator only, audit-logged).
- `GET /fleet/vehicles` with a `tabs` header (`useVehiclesByTab`) is no longer rendered — its
  summary payload isn't part of the design.
- Compliance "Set Reminder" is `PATCH /fleet/compliance/documents/:id/reminder` (`reminderDays`
  only). "Send Reminders" posts `/fleet/compliance/reminders/send` with `{ recipientEmail,
  leadDays }` (7/14/30/60/90, default 30) and mails that address the tenant's expiring/expired docs.
- Renewing a compliance document creates a new record and supersedes the old one
  (`supersededById`) rather than updating it in place.
- Financials "Cost per KM" is total cost ÷ `kmDriven` summed over `POST /fleet/financials/profitability`.

### Drivers page (`/drivers/*`)

`apps/main/src/features/drivers/` — NavLink tabs from `utils/driversNav.ts`.

- **Drivers**: the list is paged on the server (`page`, `limit`, with `query`, `status`,
  `scoreBand`, `tripBand`, `preferredChannel` filters); KPIs come from `/fleet/drivers/summary`
  (including `onJob`). The score shown is `behaviorScore` (30 days) and its band is the server's
  `scoreBand`; `null` renders "Unscored". Rows carry `completedTrips`, `onJob`,
  `licenseState` and `licenseDaysUntilExpiry`. Screens that need every driver use
  `getAllDriversQueryOptions` (walks pages of 100).
- **Compliance**: KPIs come from `GET /fleet/drivers/licences/summary` (`total`, `valid`, `expiring`,
  `expired`, `noExpiry`, `complianceRate`, `expiringWithinDays`). Suspend/reinstate use the dedicated
  `POST /fleet/drivers/:id/suspend|reinstate` routes, not a status PATCH.
  The row menu also edits (`PATCH /fleet/drivers/:id`, enterprise admin and owner operator) and
  deletes (`DELETE`, enterprise admin only) a driver; the group details dialog offers the same plus
  Remove from Group, which PATCHes the group's `driverIds`.
- **Bulk import** (drivers and vehicles): each `skipped` entry is one CSV line; `message` lists every
  problem on that line joined with `"; "`.
- **Behaviour**: `/fleet/drivers/behavior/{summary,ranking,events,geofence-alerts}`. The spec has
  no response bodies for these; `types.ts` follows the dev payloads. Geofence alerts carry ids only
  — zone names come from `/fleet/geofences`, plates from `/fleet/vehicles`.
- **Fatigue AI**: removed from the UI along with every other AI feature (see
  [design.md](design.md#ai-features-are-off)). The fatigue services stay in `packages/api/fleet`
  for when it returns: there is no list route — read `/fleet/drivers/fatigue/summary`, then
  `GET /fleet/drivers/:id/fatigue` per driver. When the deployment has fatigue switched off every
  fatigue route answers **503 `FeatureDisabled`**.

### Devices page (`/devices`)

`apps/main/src/features/device/components/pages/DeviceManagementPage.tsx` (Enterprise Admin design).

- **Active / Offline** are derived from each device's `lastSeen` (online = seen in the last 10
  minutes) — `/fleet/devices/summary` has no online/offline counts. Total and Suspended come from
  the summary.
- **Vehicle Assigned** joins `vehicleId` against `/fleet/vehicles`; **SIM Card** joins
  `GET /auth/sims` items by `assignedDevice.id` / `.imei` (the device record has no SIM fields).
- **Suspend / Reinstate** use `POST /fleet/devices/:id/suspend` / `reinstate` (the lifecycle route
  doesn't accept `suspended`). Suspending frees the vehicle. Reinstate is hidden when
  `suspendedBy === "platform"`: only a platform admin can lift that one.
  `decommissioned` is terminal — never set it from a probe.
- **Request Device** (`ui/RequestDeviceDialog.tsx`) posts `/fleet/device-setup-requests`. The API
  is a single step (quantity, use case, notes). Pickup/delivery fulfilment and the MTN store
  picker are out of scope by product decision. Manufacturer and Tracker Type stay in the form
  only until dev makes them optional (services-ts b230a04).
  When a SIM is picked, `carrierId` / `bundleId` must be ids from `/fleet/carriers` and
  `/fleet/data-bundles` (400 otherwise). This dialog sends no SIM pick today.
- **Tracking routes** are wrapped in `ServerResponse`; `tracking/requests.ts` returns `data.data`.

### Data bundles page (`/data-bundles/*`)

`apps/main/src/features/data-bundle/` follows the Enterprise Admin design, with four route tabs.

- Total Bundles comes from allocations `total`; active, expiring, expired and data used come
  from `/auth/data-bundles/summary`.
- Top Up Bundle joins `/auth/sims` with `/auth/data-bundles/rates` and `/carriers`, then posts
  `/auth/data-bundles/allocations`. The carrier-filtered `/allocations/sims` route requires a
  carrier before searching, so the SIM-first picker uses `/auth/sims` instead.
- Purchase retries reuse an `idempotencyKey` for the same SIM and plan while the dialog stays
  open. A short wallet is 402 ("Wallet balance does not cover …"); unknown carrier, bundle or
  SIM is a 400 with `field`, checked before any charge. The canonical SIM mobile number is sent; row actions accept local or international formatting.
- Allocation rows join SIM devices by normalized mobile number. The API supplies device type,
  not the reference's hardware model. Missing bundle/device values render a dash.
- Exports use the three server CSV routes, preserving the current filters.
- Analytics uses the four aggregate endpoints. Today and Yesterday send `range=custom` with
  matching `startDate` and `endDate`. A successful empty spending trend gets zero-valued days;
  failed queries show an error and retry instead of estimating totals from a partial transaction list.
- Subscription usage has no date-range parameters in the published API. Its selector is retained
  for design parity, but cannot filter the server aggregate yet.
- The design's unused Spending Limit, Auto Top-up and wallet top-up dialogs are absent; API hooks remain.
- My Bundles, Transaction History and Current Rates page on the server (`page` + `limit`
  via `useServerPagination`); exports send the filters without `page`/`limit`. The SIM
  lookups behind them still fetch 200 SIMs, and admin's bundle catalog still fetches
  100 rates and pages them client-side (its KPI cards and active/inactive filter need
  the whole catalog).

See [data-bundles-verification.md](data-bundles-verification.md) for endpoint evidence and ticket drafts.

### Device partners (`@truckmoov/api/auth/device-partner`)

Device partners sign in through `useInstallerLogin` (`/auth/installer/login`) and
carry the `DEVICE_PARTNER` role. They use the installer app (`apps/installer`), which
picks the layout and pages by role (`shared/lib/route.tsx`): partners get the
`features/partner-*` screens, installers the rest, and a role-only path such as
`/inventory` or `/jobs` sends the other role to `/not-authorized`.
Until the partner's KYC is verified, only get-started, profile and kyc answer, and
every other `/auth/installer/partner/*` route answers 404.

- `partnerRequests` + `partner*QueryOptions` cover `/auth/installer/partner/*`
  (profile, logo, KYC and documents, models and photos, stock, units, waitlist,
  paid orders and tracker swaps, installers, installations, dashboard). Every partner mutation invalidates
  `["devicePartner"]`.
- `adminPartnerRequests` + `admin*QueryOptions` cover
  `/auth/system/device-partners/*` (list, invite, suspend, reactivate, KYC decision,
  model approval, restock approval, installer KYC). Every admin mutation
  invalidates `["systemDevicePartners"]`.
- In the installer app, `usePartnerStore` and `usePartnerProfileStore`
  (`shared/stores`) map these to the screens' existing shapes. A model's
  installation guide is stored inside `wiringNotes` after a
  `--- Installation guide ---` marker, and setup steps are text
  (`Send command: <name>`, `Wait N seconds`, `Installer action: <text>`).
- The system assigns installers to installation jobs. A partner may choose one
  only when the job says `canPickInstaller` (the system ran out of people to ask);
  the job dialog shows "Choose an installer" then and never offers to change one.
  A `409 HAND_PICK_NOT_ALLOWED` on assign means the system found someone in the
  meantime: the dialog says so and refreshes. "Requires Attention" comes from the
  job's `attentionReason`, not from the web. The job detail's `history` (newest
  first) is shown as "What has happened" in the partner dialog and, read-only, on
  admin's installation details, worded by `jobHistoryWords`
  (`@truckmoov/app-core/installations/jobHistory`). Older jobs only carry the
  steps that were recorded. Partners never see FleetPro staff names: a staff step
  has `actorType: 'platform'` and no actor, and reads "FleetPro support". Admin
  gets the full actor. `problem.description` is the installer's own words.
- Stock is uploaded by IMEI and model only; partners never give or see a SIM
  number. The upload preview checks the IMEI's Luhn check digit, as the server
  does.
- Admin approves models, not stock: units of an approved model go straight into
  stock, and units of a model that is not approved are refused. Waiting models
  raise the `device_approvals` platform alert, grouped: the first goes out at
  once, the rest of a 15-minute window in one alert.
- Editing an approved model never changes it in place: wiring notes, commands,
  setup steps and the SMS password go into `pendingRevision` as the next
  `version`, and installers keep the live one until admin approves (the same
  approve / reject routes). A rejected revision leaves the live version and sets
  `revisionRejectionReason`. The SMS password is write-only: send `smsPassword`
  (blank or left out keeps it), read back only `smsPasswordSet`.
- `useUpdatePartnerInstallerSchedule` sends the working days and time slots, the only fields the partner can edit.
- The server has no routes for deleting a model, marking a unit faulty, editing an installer's other details
  or removing an installer, or editing an assigned device. Those store actions
  answer "… isn't available yet." The colours beyond primary, accent and sidebar,
  and the profile picture, are kept in the browser (`device-partner-local-branding`).

### Device orders (`@truckmoov/api/auth/device-orders`)

Pay-first device orders for tenants (and, through `applicationDeviceOrderRequests`,
the order list for applicants under the application token): stock per model at a pickup point, create and pay in one call, verify after the payment page, choosing again for a paid order whose trackers ran out (`choose`, `wait`, `stopWaiting`), the order list (polled
every 5 seconds while any order is still moving), and the waiting list. Every
mutation invalidates `["deviceOrders"]`. Error bodies keep their extra fields
(`available`, `requested`, `orderId`, `id`, `amountKobo`, `lines`) on the
normalised error, so screens switch on `code` and read them. See
`docs/device-stock-waitlist.md`.

### Login / logout mutations

`useLogin` and `useSystemLogin` call `setSession` automatically on success. `useLogout` calls `logout()` automatically on success. Components do not need to manage the store directly for these flows.

## Public onboarding-applications flow

> **Two consumers, same flow and calls:** the main app's public `/apply` page
> (`apps/main/src/features/apply/`, linked from the sign-in page's "Set up your account")
> and the landing page's Get Started dialog (`apps/landing-page/src/features/get-started/`,
> also opened by `/?apply=1`). Change both together.

The tenant-onboarding landing page uses a separate axios instance, `onboardingInstance`, defined in `packages/api/src/lib/onboarding-instance.ts`. It has its own auth model and does not read the auth store:

- No JWT. `POST /auth/onboarding/applications` returns an `applicationToken` once. Every subsequent call carries it as `X-Application-Token`.
- `useCreateOnboardingApplication()` persists the token via `setOnboardingToken` on success.
- The token is kept in memory and mirrored to web storage under the key `truckmoov_onboarding_token`, never in a URL or cookie. If it is lost, the application cannot be resumed.
  - By default that storage is `sessionStorage` (per tab), which is what the main app's `/apply` uses.
  - `setOnboardingTokenStorage("local")` switches it to `localStorage`. Call it once, before the first request. The landing page does this in `GetStartedHost`, so a saved application can resume days later. The app that opts in owns clearing the token (`setOnboardingToken(null)`) when the flow ends.
- A wrong or missing token returns **404 deliberately** — do not treat it as "not found" in the UI. The `admin request-changes` flow re-issues a fresh token by email; the app's resume route should call `setOnboardingToken` with the token from the query string.
- Payment is confirmed by the provider webhook. The payment step polls `GET :id/order` for two minutes from when payment started (kept in `sessionStorage` across the provider redirect) and calls `POST :id/payment/verify` (`useVerifyOnboardingPayment`) at the start and every 30s, which asks the provider directly and returns the same shape. When the window ends unconfirmed it says the payment is still being confirmed, never that it failed.
- The onboarding-applications endpoints are the only ones that go through `onboardingInstance`. Everything else (including admin review at `/auth/system/onboarding/applications/*`) still goes through `axiosInstance` with a bearer.

## Service structure

Each service owns three files under `src/[service-name]/`.

| File | Purpose |
|------|---------|
| `types.ts` | Request payload and response types |
| `requests.ts` | Plain async endpoint functions |
| `index.ts` | Query keys, query option factories, and mutation hooks |

Components import from the service barrel (`@truckmoov/api/[service]`), not from individual files.

## `types.ts`

Define request payloads and response types here. Use `type`, not `interface`.

```ts
export type ActivityLog  = {
  id: string;
  activity: string;
}

export type ActivityLogQuery = {
  params?: {
    search?: string
    status?: string
    page?: number
  }
}

export type User = {
  name: string;
}

export type UpdateInvitedUserPayload = {
  id: string
  data: {
    role: string
    email: string
  }
}

export type DeleteUserPayload = {
  id: string
}
```

### Response types

Most API responses share the envelope shape `{ status, message, data }` — see
[Keeping types in sync with the server](#keeping-types-in-sync-with-the-server)
for the services that do not. Use the `ServerResponse<T>` generic from
`@truckmoov/api/lib/types` to define response envelope types:

```ts
import type { ServerResponse } from '../lib/types'

export type ActivityLogResponse = ServerResponse<ActivityLog[]>
export type UserResponse = ServerResponse<User>
```

You can also use `ServerResponse<T>` inline directly in `requests.ts`:

```ts
axiosInstance.get<ServerResponse<ActivityLog[]>>('/auth/activity-log')
```

| Property | Use it for |
|----------|------------|
| `id` | URL identifiers, such as `/users/:id` |
| `data` | POST, PATCH, or PUT request bodies |
| `params` | Query string parameters |

### Error responses

Failed API calls are normalized by `axiosInstance` and `onboardingInstance` to the shared `ServerErrorResponse` shape:

```ts
export type ServerErrorResponse = {
  error: string              // HTTP status text ("Bad Request"), not the reason
  message: string
  statusCode: number
  errors?: string[]          // every problem (e.g. each validation failure); show `message`
  field?: string             // set on 400s that come with a per-field validation message
  retryAfterSeconds?: number // set on 429 cooldown responses
}
```

While a tenant's onboarding is not `fleet_ready`, purchases and device/SIM additions answer **409** `{ code: "onboarding_in_progress", message }`. In `apps/main`, gate those entry points with `useInstallationPending()` + `InstallationGate` (`features/get-started`) and read the message with `onboardingInProgressMessage(error)`.

Installation booking sends the confirmed map pin as `addressLatitude` + `addressLongitude` (see "Map pin" in
`docs/forms.md`). Staff change a job's pin with `PATCH /auth/system/installation-orders/:id`
(`useUpdateSystemInstallationOrder`): `latitude` and `longitude` always go together, alone or with `addressLine`,
`lga`, `city` and `state`. It is refused once the job is `in_progress`, `completed` or `cancelled`. In the reads,
`position: null` means the job has no pin; a missing `position` or `customer.addressLine` means the server is older
than the feature, so the screens hide that part.

`query-client.ts` registers `ServerErrorResponse` as React Query's default error type. Mutation `onError` callbacks can use `error.message` directly for toasts without casting to `Error` or reading Axios internals. Forms can bind `error.field` via `react-hook-form`'s `setError`.

## `requests.ts`

Request functions are plain async functions. They should not use React hooks.

```ts
import { axiosInstance } from "../lib/axios-instance"

import type { ActivityLogQuery, UpdateInvitedUserPayload } from "./types"

export async function getActivityLog(payload?: ActivityLogQuery) {
  const { data } = await axiosInstance.get<ActivityLog[]>("/auth/activity-log", {
    params: payload?.params,
  })
  return data
}

export async function updateInvitedUser({ id, data: body }: UpdateInvitedUserPayload) {
  const { data } = await axiosInstance.patch<User>(`/auth/invited-users/${id}`, body)
  return data
}
```

## `index.ts`

Use `index.ts` for React Query integration.

### Query keys

Export one query key object per service.

```ts
export const AUTH_QUERY_KEY = {
  user: ["user"],
  invitedUsers: ["invitedUsers"],
  activityLog: (payload?: ActivityLogQuery) => ["activityLog", payload],
} as const
```

### Queries

Wrap query configuration in a `queryOptions()` factory.

```ts
import { queryOptions } from "@tanstack/react-query"

import { getActivityLog, getInvitedUsers } from "./requests"
import type { ActivityLogQuery } from "./types"

export function getInvitedUsersQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.invitedUsers,
    queryFn: getInvitedUsers,
  })
}

export function getActivityLogQueryOptions(payload?: ActivityLogQuery) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.activityLog(payload),
    queryFn: () => getActivityLog(payload),
  })
}
```

In components:

```tsx
const { data } = useQuery(getInvitedUsersQueryOptions())
const { data } = useSuspenseQuery(getActivityLogQueryOptions({ params: { status: "active" } }))
```

### Mutations

Use `useMutation`. On success, invalidate the relevant query keys. Toast calls belong in the component's `onSuccess` handler — keeps the package UI-framework-agnostic.

```ts
import { useMutation } from "@tanstack/react-query"

import { queryClient } from "../lib/query-client"
import { updateInvitedUser } from "./requests"

export function useUpdateInvitedUser() {
  return useMutation({
    mutationFn: updateInvitedUser,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.invitedUsers })
    },
    onError: () => {
      toast.error("some error")
    }
  })
}
```

Apps should provide the shared `queryClient` from `@truckmoov/api/lib/query-client` to `QueryClientProvider` so package mutation hooks invalidate the same React Query cache the app renders from.

## Naming

| Item | Pattern | Example |
|------|---------|---------|
| Request function | verb + resource | `getInvitedUsers()` |
| Query options | request name + `QueryOptions` | `getInvitedUsersQueryOptions()` |
| Mutation hook | `use` + action | `useUpdateInvitedUser()` |
| Query keys | service + `QUERY_KEY` | `AUTH_QUERY_KEY` |

## Component imports

Import from the service barrel, not from `requests.ts` or `types.ts`:

```ts
import {
  getInvitedUsersQueryOptions,
  useUpdateInvitedUser,
} from "@truckmoov/api/auth"
```

## Forms

Pair form submission with a mutation hook:

```tsx
const mutation = useUpdateInvitedUser()

function onSubmit(data: FormValues) {
  mutation.mutate(
    { id, data },
    {
      onSuccess: () => {
        toast.success("User updated")
      },
      onError: (error) => {
        toast.error(error.message)
      },
    },
  )
}

<Button type="submit" disabled={mutation.isPending}>
  Save
</Button>
```

See [forms.md](forms.md) for the full form pattern.

## Adding a new service

1. Create `packages/api/src/[service-name]/` with `types.ts`, `requests.ts`, `index.ts`
2. Add a subpath export in `packages/api/package.json`:
   ```json
   "./[service-name]": "./src/[service-name]/index.ts"
   ```
3. Re-export the service's types from its `index.ts` so consumers get them from
   the barrel:
   ```ts
   export type * from './types'
   ```

No `tsconfig.app.json` change is needed — the `@truckmoov/api/*` wildcard path
already covers any `src/[service-name]/index.ts`.

### Installer KYC

Sign-in lands an installer or device partner on `/get-started` until its KYC is submitted
(`verifying`, `manual_review` or `verified`; a rejected one counts as not submitted), and on the dashboard
after; a deep link that needed a session wins (`features/auth/utils/landingPath.ts`). The status comes from
the server (`GET /auth/installer/get-started` or `GET /auth/installer/partner/kyc`), so every device and
browser agrees; the sidebar's Get Started entry retires on the same server status. Only the form draft and
ticked optional steps stay in the browser.

`auth/installer-kyc.ts` covers the installer's own Get Started and KYC: `GET /auth/installer/get-started`
(`{ partner, kyc, ready }`), `GET|PATCH /auth/installer/kyc`, `POST /auth/installer/kyc/documents/id_copy`
(the one document, PDF/JPG/PNG up to 5 MB), `GET .../kyc/documents/id_copy` (short-lived link) and
`POST /auth/installer/kyc/submit`. Submit answers 400 with field `liveness` until the face check is done:
`POST .../kyc/liveness/session` opens it (the ID type and number must be saved first, and changing either asks
for the check again) and `GET .../kyc/liveness` reads the result, where `passed` and `review` both count as done
(`features/get-started/components/ui/FaceCheck.tsx`). Never name the check's provider to installers.
The view is the partner `KycView`. Name, email and phone live on the
installer record: KYC overlays them into `fields` and ignores them on save, so the form saves a changed
name or phone through `PATCH /auth/installer/profile` first. KYC takes API keys, not the design's labels
(`workingDays` `mon`…, `timeSlots` `08:00-10:00`, `idType` `nin` | `drivers_licence` | `voters_card` |
`international_passport`, capability keys); `features/get-started/utils/verification.ts` maps both ways.
`city` is free text, `lga` and `serviceAreas` must be LGAs of `state` in the API's spelling. Submit runs the
verifier, which for now verifies every complete submission; a verified KYC copies state, city and
capabilities onto the installer, so the mutations also refresh `installerProfile`.
