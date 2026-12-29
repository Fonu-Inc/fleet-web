# Admin changes checklist — fleetflow sync (20 Nov 2026)

Tracks the platform-admin changes listed in *Fleet Pro — Documented Changes* (20 Nov 2026)
against `apps/admin`. The reference implementation is `fleetflow-pro-main_vercel`
(`src/pages/platform/*`). See [page-parity.md](page-parity.md) for how a port is done.

Legend: `[x]` done · `[ ]` to do · `[~]` partial / differs on purpose · **⚠ decision** needs a call
· **🔌 no API** has no `packages/api` backing.

## 1. Audit & Compliance — one page

Reference: `PlatformAuditCompliance.tsx`, `LegacyAuditRedirect.tsx`, `lib/audit/unifiedAudit.ts`,
`lib/security/auditEvents.ts`. Target: `/audit-compliance` — `features/audit/components/pages/AuditCompliancePage.tsx` (replaced the
`/security` layout and `pages/platform/PlatformComplianceAudit.tsx`, both deleted).

- [x] Sidebar: replace **Security** + **Compliance & Audit** with one **Audit & Compliance** entry (`ShieldCheck`) — `features/dashboard/utils/sidebarNav.ts`
- [x] Route the new page; old URLs redirect instead of 404 (`legacyAuditRedirect` loader in `route.tsx`, also covers `/security/*`) — `/security?tab=events` → `view=security`, `tab=sim-audit` → `view=sim`, `/compliance-audit?tenant=X` keeps `tenant`
- [x] **⚠ decision** — `/security/payments-access` and `/security/devices-sims` are enforcement tools with no fleetflow counterpart; decide where they live once the Security entry goes — **decided: followed fleetflow — Security section removed, URLs redirect.** `SuspendAccessDialog` (still used by Tenants) moved to `features/tenants/components/ui/`
- [x] Three summary cards: Total Entries (`Archive`), Immutability "Enforced" (`Lock`), Retention (NCC) "7 years" (`ShieldCheck`) — `grid gap-3 sm:grid-cols-3`
- [x] No Overview tab — cards go straight into the audit log card
- [x] Saved views in `?view=`: All activity · Security Events (`security` + `api_key`) · SIM Audit (`sim`) — now Radix `Tabs` (`TabsList aria-label="Audit views"`) around the audit card, per the fork (§8); were pills
- [x] Combined entry type covering sign-ins, security events, SIM, KYC, invoices, webhooks, API keys, tenants, users, devices (category derived from `action` / `resourceType`)
- [x] **⚠ decision / 🔌** — data source: `SystemAuditLogEntry` has no severity, location or device. Live rows come from `getSystemAuditLogQueryOptions` (limit 500) via `fromSystemAuditEntry`; an empty or failed log renders the page's own empty/error state. Outcome, severity and source are derived from the action, category and actor: failures are **medium**, refused security actions **high**, blocked/compromised **critical**, person-led actions **Integration**, automated ones **System**. Location and device stay "—" because the endpoint carries neither
- [x] Columns: Timestamp · Actor · Event (+category) · Outcome / Severity · Resource · Tenant · IP & Location · Source · Actions (View)
- [x] Row click / View opens a detail `Dialog` (device, failure reason, attempts, all details); `?event=<id>` deep-links to it, cleared on close
- [x] Search ("Search actor, event, resource, tenant, IP or location...") + filters: tenant, user, event type, category, outcome, severity, source, date range; `?tenant=` pre-applies
- [x] Only the table scrolls horizontally on mobile/tablet (`min-w-0` card, `overflow-x-auto` wrapper, `min-w-[1180px]` table)
- [x] Scroll hint shown whenever the table overflows — **including wide desktop** (fleetflow's outstanding item; it only shows below `xl`) — `useHorizontalOverflow` (ResizeObserver), plus a right-edge fade while columns remain
- [x] Footer: "{n} of {total} entries · {view}" + "Entries are immutable. Retained for 7 years per NCC regulatory requirement." The summary card and footer use the API's real `total`; the table loads the latest 500 and says so when the log is larger
- [x] Dashboard Quick Actions "Security" card → Audit & Compliance ("Open audit log") — `features/dashboard/components/overview/QuickActions.tsx`
- [x] `auditEventHref(id)` links the bell's security entries to the audit page
- [x] Security alert preferences live under Settings → Notifications (see §2.6)
- [x] Notifications bell reads the live system activity log; read/clear state is local

## 2. Settings — seven tabs

Reference: `PlatformSettings.tsx` (Radix tabs, mostly localStorage). Target today: General · Team ·
Telephony · Notifications · Security. Target keeps route-based tabs (`SettingsLayout` already
renders fleetflow's tab-list look).

- [x] **1. My Profile** — name, email (read-only), phone, photo (2MB cap); wired to `getProfileQueryOptions`/`getMeQueryOptions`, `useUploadMedia` + `useUpdateProfile` — `MyProfileCard.tsx`; Change Password row wired to `useSystemChangePassword` — `AccountSecurityCard.tsx`
- [x] **2. Platform Profile** — platform name + support email, and `profile` (contact phone, business address, logo uploaded via `useUploadMedia` and saved at once), all system settings
- [x] **3. Platform Features** — Allow New Tenant Registration + Maintenance Mode are *saved* here (better than fleetflow's display-only). Enable Beta Features **left out — placebo** (`enableBetaFeatures` type comment)
- [x] **4. Display Defaults** — timezone, reporting range (incl. Yesterday), date format and time format, all system settings `defaults`
- [x] **5. Team & Access** — admins + invites panels (invite carries a staff role); roles card, matrix and role editor on `/auth/system/roles` (predefined staff roles view-only, custom roles editable); per-person permissions saved as a personal role (`PUT /auth/system/admins/:id/permissions`) — `features/settings/hooks/useStaffAccess.ts`. Portal Session Timeout removed from the Account & Security card on request
- [x] **6. Notifications** — alert settings mapped onto `PlatformAlertSetting`: master switch, recipient email, Email / SMS / In-app channels (in-app alerts land in the header bell via `/auth/system/notifications`), event categories, Suspicious Activity (`security_alerts.minSeverity` low vs high), Test button (`POST /auth/system/alert-settings/test`)
- [x] **7. Support Preferences** — support email (shared), and `support` (support phone, response-time commitment), all system settings
- [x] Remove Data Retention + Backup Frequency card
- [x] Telephony off the settings tab bar (routes + components kept)
- [x] AI — already absent from admin settings
- [x] Block IP Addresses — already absent
- [x] Tenant Onboarding Rules — already absent from global settings
- [x] Security tab off the bar (`/settings/security` redirects to `/settings`); personal 2FA (`TwoFactorSetupCard`) moves into My Profile
- [x] Outstanding (from the document): Platform Features switches persist — **already true here** for the two wired switches

## 3. Applications by Tenants table

Reference: `components/platform/KYCReviewPanel.tsx`. Target: `features/tenants/components/ui/TenantOnboardingPanel.tsx`.

**Superseded by the full replica (§8, 21 Nov 2026):** the panel is now a line-for-line copy of `KYCReviewPanel`; the earlier 9-column truckmoov variant (Stage column, decision dropdown, own search/selects) is gone.

- [x] Hand-rolled `Table` exactly as the fork: `w-full min-w-[1240px] table-fixed …`, `<colgroup>` 17/13/13/9/9/16/10/13 % with the fork's min widths — **8 columns**: Tenant Name · Contact Person · Tenant Type · Number of⏎Vehicles · Devices⏎Requested · Status · Date⏎Submitted · Actions
- [x] Horizontal scroll inside the table on small screens + "Scroll sideways to see all columns →" hint (`xl:hidden`, as fleetflow)
- [x] Type / status badges wrap (`h-auto whitespace-normal break-words leading-tight`, status `max-w-[150px] line-clamp-2`, `title` = the label)
- [x] Status shows the fork's decision labels — live status mapped by `toDecision` (`utils/onboarding.ts`): draft / submitted / under_review → "Pending review", changes_requested → "More information needed", approved → "Approved", rejected → "Rejected"
- [x] **View Application** (outline, `Eye`) is the only row action; approve / request changes / reject live on the application review page
- [x] Card "Applications by Tenants" (no `bg-card/50`), **Export Data** button (fork CSV: Organization Name, Email, Contact Person, Tenant Type, Application Type, Status, Date Submitted → `tenant-onboarding.csv`), `TableToolbar` with "Search tenants…", the four decision statuses, filter popover Organization Type / Date Applied / Device Quantity / Vehicle Quantity
- [x] Data: one live page (`page 1, limit 100`) of `getSystemOnboardingApplicationsQueryOptions`, filtered client-side like the fork; a "Showing the latest 100 of N" note appears only when there are more
- [x] Sidebar collapsed on smaller screens — below 768px the admin sidebar is an off-canvas drawer, closed by default
- [x] Dashboard summary cards single column on narrow mobile — now the fork's `grid gap-4 md:grid-cols-2 lg:grid-cols-5` (single column below `md`), see §8

## 4. Tenants & Onboarding summary cards — original design

Reference: `components/dashboard/StatCard.tsx`. Target: `apps/admin/src/components/dashboard/StatCard.tsx`.

- [x] StatCard back to the original: `p-5`, `gap-4`, `text-2xl` value, `overflow-hidden` (shared — applies to every admin StatCard)
- [x] Total Tenants monthly growth indicator ("this month") — derived from `getSystemTenantGrowthQueryOptions(2)`; no pill is shown until there is a previous month to compare
- [x] Tenants cards: Total / Active / Suspended / Terminated / Inactive Tenants (`Building2`, `CheckCircle` success, `Ban` warning, `AlertTriangle` danger, `Clock`), `grid gap-4 md:grid-cols-3 lg:grid-cols-5` — live from the tenants summary
- [x] Onboarding cards: Total Applications (`FileText`) / Pending Review (`Clock`) / Approved (`CheckCircle` success) / More Information Needed (`AlertTriangle` warning) / Rejected (`XCircle` danger), `grid gap-4 md:grid-cols-3 xl:grid-cols-5` — live from the onboarding summary (`changesRequested` → More Information Needed)
- [x] Icon top-left, label beside, value underneath — already the layout

## 5. Platform Dashboard — no date filter

- [x] No page-level date filter; cards and lists are all-time (parameterless queries)
- [x] Charts keep their own range controls (`RangeFilter`)
- [x] Header supports page actions — `shared/components/layout/PageHeaderActions.tsx` (see design.md → Layout anatomy)
- [x] **Superseded by §8 (fork sync):** the fork brought back a page-level period selector — This Week / Last Week / Overall, default Overall — in the dashboard's `<PageTitle>` action slot (`PeriodSelect`). "Date filter removed" above no longer holds

## 6. WhatsApp Setup hidden from Platform Admin

- [x] Removed from the Communications group — `sidebarNav.ts`
- [x] `/whatsapp` redirects to `/inbox` — `shared/lib/route.tsx`; orphaned `PlatformWhatsAppSetup.tsx` deleted
- [x] `apps/main` keeps its WhatsApp Setup entry

## 7. Smaller improvements

- [x] Installer pool description under the table header — `DataTable` `headerNote` prop, used by `InstallersPage.tsx`
- [x] SIM Activation cards — admin never had the auto-added descriptions; nothing to remove
- [x] Enterprise Admin walkthrough in roadmap — fleetflow QA note, not applicable here

## 8. Fork sync (fleetflow-pro-fork-main, 21 Nov 2026)

Reference moved to `fleetflow-pro-fork-main` (`src/pages/platform/*`). Ported from `diff -u` of old vs fork.

### Tenants, Application review, IoT SIMs, Devices

- [x] Tenants — centred wrapping `TabsList`, tabs **All Tenants** / **Onboarding** (the Telecom Master tab was removed; `TmNumbersPanel` is no longer mounted), per-tab `<PageTitle>` under the tab bar ("Tenants" / "Tenants Onboarding") — `TenantsPage.tsx`
- [x] **🔌** Telecom Master panel — `features/tenants/components/ui/TmNumbersPanel.tsx` + `features/tenants/utils/tmNumber.ts` (with fork's `tmNumber.test.ts`). Live from `GET /auth/system/telecom-master` (list), `/:id` (detail + events) and `POST /:id/retry`; the retry endpoint re-queues failed verification/allocation requests and records the event. MTN provider processing behind the queue is still pending.
- [x] **All Tenants — full replica** of `PlatformTenants` (`TenantsPage.tsx`): fork card copy ("…plan, lifecycle status, and quota usage."), fork `ExportButton` columns, hand-rolled search ("Search by name or email...") + status `Select` + `PlatformFilterPopover` (Organization Type / Billing Model / Plan / Status / Last Active), hand-rolled sortable `Table` (Tenant · Primary Contact · Tenant Type · Status · Vehicles · Drivers · Devices · Last Active · Date Added · menu). Plan and SIMs columns dropped. Status via the fork's `normalizeStatus` (pending/trial → Inactive); tenant type folds to Enterprise / Owner-Operator (`utils/tenants.ts`). Dates use the fork's `toLocaleString` shape via `formatWithPattern("M/d/yyyy, h:mm:ss a")`. Rows: View Details · Reinstate/Suspend · Terminate
- [~] Suspend (row menu and sheet) still opens `SuspendAccessDialog` — the status endpoint requires a reason for anything but `active`; the fork suspends in one click
- [x] **Tenant details — full replica** of the fork's `TenantDetailsSheet`: Overview (Basic Details dl) · Vehicles · Drivers · Devices · Documents · Audit Log, `grid-cols-7`, "View … details" record dialog, Activate for suspended/inactive. Vehicles/Drivers/Devices/Documents/Audit are live (tenant resources, documents, audit-log endpoints). Removed with the fork: SIMs, KYC & Docs verification badges, Billing (trial card, billing facts/model), Data Export, Plan Usage + quota editor, Enabled Features — `TenantQuotaEditor.tsx`, `TenantTrialCard.tsx`, `TenantDataExportPanel.tsx` (and `OnboardingStageStepper.tsx`) are now unused
- [x] **Application review — full replica** of `ApplicationReview` (`OnboardingApplicationPage.tsx`): `<PageTitle>` org name + "Enterprise · Customer", Back + Approve / Request More Information / Reject (shown while the application is in review), Returning-customer + decision badge + "Submitted …", Business Details (`applicationFormSections`), Fleet Requirements (`FleetRequirementsReview`), Submitted Documents card (View Documents opens the fresh signed link), Rejection Reason / Information Requested, Review Notes, Device & SIM Allocation on approved apps (`TenantHardwareAllocation`), "Decision recorded …". The fork's decision dialog (Area + Reason) calls the live hook (`reject` / `requestChanges` / `approve`); the area prefixes the reason
- [~] Truckmoov-only, kept because the live workflow needs them: Mark provisioned / Resend changes-requested / payment / setup link in a `MoreHorizontal` menu beside Back; Approve / Reject per document on the Submitted Documents rows (approval is refused while a document is rejected or missing); payment-mismatch notices; the provisioning hint. Dropped (not in the fork): registry verifications card, onboarding progress stepper, applicant card, activity timeline, application reference
- [x] **Dashboard/tenant mock values removed:** Total Tenants growth is live; overdue-row tint uses `SystemTenant.overdueInvoices`; `getBillingModel` uses `SystemTenant.billingModel`; the returning-customer/application-kind placeholders, sheet `demoAudit`, KYC demo documents, notification demo feed and audit demo fallback are gone. Remaining non-mock placeholders: "Business location" / "State" read "—" (one address line); missing vehicle fields "—" (`FleetRequirementsReview.tsx`); `TenantHardwareAllocation` shows requested devices only; vehicle VIN/year/type/load and device firmware/protocol "—"; document View/Download only toast (no tenant-document download link)
- [x] IoT SIMs — (10 Dec: the design dropped the Activation tab, so the page is SIM Inventory only, no tab bar, no row checkboxes or SIM ID column) `<PageTitle>` "SIM Inventory"; Import SIM / Register New SIM moved into `<PageActions>` — `PlatformSIMs.tsx`, `SimInventoryTab.tsx`. Fork's mock `deviceId` edits skipped (SIMs are live)
- [x] Devices — `TAB_HEADINGS` + `<PageTitle>` under the tabs, wrapping `TabsList`; tabs renamed to the fork's Assigned Devices / Device Request / Device Inventory (card titles too); Add Device Model in `<PageActions>` — `PlatformDevices.tsx`, `PlatformDeviceManagement.tsx`, `DeviceCatalogManager.tsx`. (8 Dec 2026: the design dropped the Device Inventory tab; tabs are now Assigned Devices / Device Approval / Device Request / Stock Waitlist. Device inventory belongs to the device partner app, so `DeviceCatalogManager`, `DeviceInventoryModels`, `ui/catalog/*` and `ImportPlatformStockDialog` are deleted.)
- [x] Devices — fork's **Record Assignment** dialog in `<PageActions>` (`management/RecordDeviceAssignmentDialog.tsx`) wired to `POST /auth/system/devices/assign`; the platform moves stock devices to a tenant and records the assigned date
- [x] Devices — **Edit Device Details** dialog (`management/EditDeviceDialog.tsx`) from the row menu, wired to `PATCH /auth/system/devices/:deviceId` for manufacturer, model, firmware, protocol and service state
- [~] Devices — the fork's **Current Location** block in the details sheet is not shown: the system device detail endpoint carries no coordinates or speed

### Settings, Audit & Compliance, Billing, M2M IoT Bundles, Support

- [x] Settings — each tab's heading (fork `TAB_HEADINGS`) as `title`/`description` on `SETTINGS_TABS`; `SettingsLayout` renders `<PageTitle>` under the tab bar via `settingsHeading(pathname)`; off-bar Telephony routes get "Telephony" — `settingsNav.ts`, `SettingsLayout.tsx`
- [x] Settings — Save Profile (My Profile, Platform Profile) and Save Support Preferences moved into `<PageActions>` (submit buttons keep `form={…_FORM_ID}`, so they still submit from the portal) — `MyProfileCard.tsx`, `PlatformProfilePanel.tsx`, `SupportPreferencesPanel.tsx`
- [x] Telephony — fork dropped transcription: Transcriptions cost tile removed — `TelephonySettings.tsx`
- [x] Audit & Compliance — saved views are Radix `Tabs` (`TabsList aria-label="Audit views" className="h-auto flex-wrap"`, `TabsContent value={view}`); in-body subtitle removed (automatic heading shows it); overflow-aware scroll hint kept — `AuditCompliancePage.tsx`
- [x] Billing — own h1/intro removed; centred `TabsList` (`flex w-max mx-auto`) moved above the KPI cards with `<PageTitle {...TAB_HEADINGS[tab]}>` under it; Add M2M License Plan in `<PageActions>` — `PlatformCommercialBilling.tsx`, `LicensePlansTab.tsx`. First tab and heading now match the design app: "Chargeable Items"; each plan lists as a `_Yr1` and a `_RENEW` product row (replaced by section 14)
- [x] M2M IoT Bundles — controlled top-level tabs above the KPI strip (`flex w-fit mx-auto …`), `<PageTitle>` "M2M Data Bundles" / "Tenant Adoption", Add Bundle in `<PageActions>`, `p-6` dropped; Tenant Adoption loses the Carrier filter, column, search term and CSV column — `PlatformDataBundles.tsx`
- [x] Support — `TAB_HEADINGS` (Support Dashboard / All Tickets / Escalated Tickets) + `<PageTitle>` under the wrapping `TabsList` — `PlatformSupport.tsx`
- [x] All Tickets — **Tenant Type** column (Owner-Operator / Enterprise / —) from each tenant's organisation types (`getSystemTenantsQueryOptions`) — `AllTickets.tsx`. Not in the CSV: export is server-side
- [x] All Tickets — reporter shows the API's `reporterName` (installer name, or the tenant user resolved from `createdBy`), and ticket IDs use the server's `#tkt-n` `displayId`
- [x] Manage Ticket — status block above the tabs; Details / Escalate tabs; **Open Conversation** opens `TicketConversationDialog` with the message thread and reply composer; no duplicate Messages tab
- [~] Fork `lib/bundleRenewalOutlook.ts` / `bundleTransactionReceipt.ts` — used only by the tenant `admin/DataBundles` page, not the platform one; not ported here

### Installation & Platform Dashboard

- [x] Installation — Installers / Installations Radix tabs (`?tab=installations`), centred wrapping `TabsList`, `<PageTitle>` under it ("Installer" / "Installations" + fork descriptions); Add Installer moved from the card header to `primaryActions` (installers tab only) — `InstallersPage.tsx`
- [x] Installer stat titles: Active Installers · Invitations Sent · Suspended Installers
- [x] Installer availability badge: "Assigned to a job" (warning) vs "Available" (success) — assigned when the API's `activeJobs > 0` or a live installation order names the installer and is not completed/cancelled (fork `installerHasActiveAssignment`)
- [x] `PlatformFilterPopover` with Availability / Date Added (`createdAt`) / Last Activity (`lastActivityAt`). No API params for these: with a filter on, the page loads one 100-row page and filters + pages it client-side; otherwise it stays server-paged
- [x] Installations tab — fork `PlatformInstallationsTab` / `PlatformInstallationDetails` / `InstallationStatusBadge` + `lib/platformInstallations` (with its tests) in `features/installers/{components/ui,utils,hooks}`, **live** from `getSystemInstallationJobsQueryOptions` (`/auth/system/installation-orders`, one 100-row page, refetched every 30s) — the fork's own live branch, not its demo stores
- [x] Waitlist tab (`?tab=waitlist`, design app 25 Nov 2026) — `PlatformWaitlistTab`: every `unassigned` installation order (`status=unassigned`, one 100-row page), flagged **Requires Attention** when no active installer covers its state (`waitlistRecords` in `utils/platformInstallations.ts`, client-side; nothing flagged until the installer list loads). Stat cards Total / Awaiting Assignment / Requires Attention / Scheduled Within 7 Days (counts overdue bookings too, as the design app does); search, Tenant type / Status / Date created filters and Export are client-side; View opens `PlatformInstallationDetails` without the assign button. `PlatformInstallationDetails` also shows the job's "What has happened" history from the backend, read-only. `InstallationStatusBadge` is now `rounded-full px-2.5` and the details field reads "Installation Location", both matching the design app
- [x] Installations — Tenant Type, Customer email, Date Created and Date Started now come from `SystemInstallationJob` (`applicantType`, `customerEmail`, `createdAt`, `startedAt`); the tenant-type and date filters match live rows
- [x] Installation details — the dialog reads `GET /auth/system/installation-orders/:id` and renders the live Vehicles / Devices / SIMs tabs, checklist progress and completion evidence; the vehicles/devices/sims tabs fall back to "not recorded" when the booking has no units
- [x] Installation map pin (25 Dec 2026, approved design "Installation map pin") — the details dialog shows the site's pin or "No map pin" (`InstallationSite`). Staff set or move it, or change the address with its pin, through `PATCH /auth/system/installation-orders/:id` until the job is in progress, completed or cancelled (`canChangeSite`). Pickup-store jobs take a pin but no address change. Both job lists mark fixable jobs without a pin (`needsPin`)
- [x] Installation Assignment — (10 Dec: removed; the design assigns installers automatically and its details dialog has no assign / reassign action, so `InstallerAssignmentList` and the dialog are gone. The API hook remains in `packages/api`.) Previously `InstallerAssignmentList` + the details dialog's assign action persisted through `POST /auth/system/installation-orders/:id/assign`. An unassigned booking moves straight to Scheduled; reassigning a scheduled or overdue booking keeps its status; work that has started is refused. `assigned` now renders as **Awaiting Acceptance** instead of being folded into "Awaiting Assignment"
- [x] Badge variants `installationScheduled/Awaiting/Completed/Cancelled/Progress/Attention` — `packages/reusables/.../badge.tsx`; `--installation-scheduled` token on the fork's line numbers in `packages/reusables/src/index.css`; colour mapped in both apps' `tailwind.config.ts`
- [x] Dashboard is now a **full replica** of the fork's `PlatformDashboard` (user override of page-parity.md's "keep the existing label" rule): `<PageTitle>` with the full report-period `PeriodSelect` (Overall … Last Year, as of 10 Dec) → Quick Actions (Manage Tenants · Manage Devices · Manage IoT SIMs · Audit & Compliance; Assign Installer to Job dropped 10 Dec) → five fork KPI `KpiTile`s (Total Tenants · Active Tenants (success) · Total Vehicles by Tenant · Total Drivers by Tenant · Total Devices by Tenant, each `changeLabel="vs last month"`) → tabs **System Overview** (Revenue & Tenant Growth area chart + Platform Totals bar chart, Recent Platform Activity) / **Tenants** (`StakeholderOverviewTab`: Enterprises / Owner-Operators cards, Tenant Distribution pie, Assets by Tenants, Top Organizations by Assets; then Vehicles per Tenant bar chart) / **Devices & SIMs** (Device Distribution by Manufacturer, Weekly Data Usage (GB)) — `PlatformDashboard.tsx`, `features/dashboard/components/overview/*`, `features/dashboard/hooks/useDashboardTotals.ts`
- [x] Removed truckmoov-only pieces the fork doesn't have: GPS Messages/hr and Collected This Month KPIs, the IoT stats row (Total IoT SIMs / Devices, Data Usage Today, Total Data Bought), System Health, SIM carrier, Top Tenants This Month, Tenants by Plan, the tenant-growth line and the `RangeFilter` controls. Deleted `IotStats`, `MetricCard`, `SimCarrierCard`, `SystemHealthCard`, `TenantsByPlanCard`, `TopTenantsCard`, `RangeFilter` and the unused stub `components/platform/StakeholderOverviewTab.tsx` (rebuilt live under `overview/`)
- [x] Live data: KPIs + Platform Totals (overall → `getSystemDashboard` / `getSystemTenantsSummary` (active) / `getSystemDevicesSummary`; This/Last Week → tenants onboarded in the period from `getSystemTenants`, summed, as the fork), revenue (`getSystemRevenueByMonth(12)`, NGN/USD via `useCurrency`), Recent Activity (`getSystemActivityLog`, period filters a 100-entry window by `occurredAt`; icon bucketed from service/entity/action; tenant name from the tenant list, else "System"), Tenants tab (`getSystemTenants`; tenant type = fork rule — owner-operator wins, else Enterprise), Vehicles per Tenant (period tenants), manufacturers (`getSystemDeviceManufacturers`, wired to the chart's range control), data usage (`getSystemSimDataUsage(7)`)
- [x] The five KPI `change` percentages are live from `GET /auth/system/dashboard` (`changes.totalTenants`, `activeTenants`, `totalVehicles`, `totalDrivers`, `totalDevices`); no fallback constants. No demo chart series remain
- [~] As the fork, the Revenue & Tenant Growth and Tenant Distribution range controls are presentational (chart always shows 12 months / all tenants). The manufacturers control offers 7 / 30 / 90 days only (fork: Today / Yesterday / 7 / 30) because the endpoint takes no shorter window. Period selector doesn't apply to the revenue, manufacturer, data-usage or Tenants-tab stakeholder figures (fork doesn't either)

## 9. Backend wiring — IoT SIMs and M2M IoT Bundles (22 Nov 2026)

The fleetflow screens are unchanged; this wires the fields the reference showed as mock or "—" to the
`apps/auth` routes behind them (`/auth/system/sims/*`, `/auth/system/bundle-catalog/*`,
`/auth/system/bundle-adoption`). Types are hand-written in `packages/api/src/auth/types.ts` (see [api.md](api.md)).

### IoT SIMs

- [x] SIM Inventory cards — Assigned and Suspended read `summary.assigned` / `summary.suspended` (`SystemSimsSummary`); they were picked out of `byStatus`
- [x] Activation cards — Completed reads `summary.completed` from `GET /auth/system/sims/batches/summary`. The extra all-batches query that counted it is gone; the all-batches list still feeds the Operator filter options
- [x] Bulk Import — Download Template fetches `GET /auth/system/sims/import/template` (`getSystemSimImportTemplateQueryOptions`). The file's header is `ICCID,Phone Number,IMSI,Carrier`, which is what `parseSimCsv` reads; the inline template text is gone
- [x] An approved SIM request is recorded as a completed batch (SIMs reach the tenant already activated on the bundle it paid for), so Activation no longer shows approved requests as pending forever. No admin code change

### M2M IoT Bundles

- [x] Data Bundles — the catalogue is the platform's own `GET /auth/system/bundle-catalog` (`status=all`), not the tenant `data-bundles/rates` route, which hid inactive bundles. The carrier label is `carrierName`. `BundleCatalogItem` in `packages/api` now matches the server (`carrier`, `carrierName`, `price`, `active`)
- [x] KPI strip — Total Active Bundles, Expiring in 7 Days, SIMs Across Tenants and Monthly Bundle Spend come from `GET /auth/system/bundle-catalog/summary` (`getBundleSummaryQueryOptions`); three of them were "—"
- [x] Add Bundle — the Active switch is sent on create (`active`); the follow-up update that switched a new bundle off is gone. A duplicate code answers 409 and shows as the error toast
- [x] Export Data (catalogue) — server-side `GET /auth/system/bundle-catalog/export` with the table's search, carrier and status, instead of a browser-built CSV
- [x] Tenant Adoption — live from `GET /auth/system/bundle-adoption` (`getBundleAdoptionQueryOptions`). Each tenant's live bundles are grouped per mobile number into the table's existing shape (`toTenantAdoption`); the tab no longer renders an empty constant. Monthly spend is the server's `monthlySpendNgn` (live bundles only, yearly divided by 12)
- [x] Tenant Adoption search and Bundle Type filter run on the server (`search` and `bundleType` on `GET /auth/system/bundle-adoption`), by SIM: a mobile number stays when it has a bundle of that kind and the search finds the tenant name, the number, its ICCID, its plate or a bundle name. The table queries with them (the search waits 400 ms) instead of filtering rows in the browser
- [x] Tenant Adoption Export Data — `GET /auth/system/bundle-adoption/export` with the same search and bundle type: one row per live bundle (Tenant · Mobile Number · ICCID · Vehicle · Bundle · Type · Price · Expires), the columns of the fork's CSV. It is no longer built in the browser
- [x] Tenant Adoption Vehicle — the registration plate, named by fleet (`GET /fleet/internal/tenants/:id/vehicle-labels`, asked once per tenant). Blank when the SIM has no vehicle or fleet cannot be reached
- [~] Subscription vs Top-up is derived by decision, not stored: the first live bundle on a mobile number is its Subscription and each one added on top is a Top-up (`kind` on the adoption line)

## 10. Device partners (7 Dec 2026)

Reference: `PlatformPartners.tsx` + `components/platform/DevicePartnersTab.tsx`, and
`components/devices/DeviceModelApproval.tsx`. Data: `@truckmoov/api/auth/device-partner`
(`/auth/system/device-partners/*`).

- [x] **Partners** sidebar entry (`Handshake`, after Installation) → `/partners` —
  `features/partners/components/pages/PartnersPage.tsx`. Device partners only: the Channel
  Partners tab is left out, so there is no tab switcher. KPIs from the list's `summary`; table,
  search, status, KYC (Completed = `kycStatus === "verified"`) and date-added filters and Export
  run over one 100-row page (the API cap). Invite dialog (`POST`), View dialog with Suspend
  (active) / Reactivate (suspended).
- [x] Devices → **Device Approval** tab (`model-approval`, after Assigned Devices) —
  `features/devices/components/ui/DeviceModelApprovalTab.tsx`, over `GET .../models`, with
  approve / reject (reason of at least 10 characters).
- [x] Review dialog loads `GET .../models/:id` for Device Media (`photoUrls`, presigned) and splits
  Wiring Notes from the Installation Guide. The tab follows `?tab=` in the URL, so the alert
  link `/devices?tab=model-approval` opens it.
- [x] Review dialog shows the Version, a new version waiting (its details replace the live
  ones, and it counts as Waiting for Approval), Security (whether an SMS password is set; the
  value never reaches the browser), and **Other Commands**: library commands no setup step
  sends. The POC called these "Troubleshooting commands"; renamed because they include
  commands such as a reboot that are not troubleshooting. Since 8 Dec they sit inside Setup
  Sequence as "Other commands (not part of the sequence)" chips, where the design app puts them.
- [x] Settings → Notifications: **Device Approvals** row, alert type `device_approvals`.

## 11. Devices tab bodies — design app `/platform/devices` (8 Dec 2026)

Reference: the design bundle's `Mqe` (Assigned Devices), `Gts` (Device Approval), `nqe` (Device
Request) and `Lqe` (Stock Waitlist). Live data is unchanged; only the markup moved.

- [x] Assigned Devices — four `StatCard`s above the card (All Devices · Active · Inactive ·
  Suspended), search "Search by ID, IMEI, or tenant...", status All / Active / Inactive /
  Suspended, table `min-w-[1150px]` with the design's column widths, SIM cell `msisdn · carrier`,
  badges Active / Inactive / Suspended, empty states "No devices assigned to tenants." / "No
  devices match your filters.", skeleton card while loading. Only Record Assignment sits in
  `<PageActions>` — `PlatformDeviceManagement.tsx`, `management/deviceStatus.ts`
- [~] 🔌 The list summary has no Suspended count: Suspended is the `total` of a
  `lifecycleStatus=suspended` query, Inactive is All − Active − Suspended. The status filter sends
  `bucket=active|inactive` or `lifecycleStatus=suspended`; the API has no "not active" filter, so
  Inactive shows the `inactive` bucket only
- [~] Removed with the design: the scope select (assigned / stock / all — the tab lists assigned
  devices only) and Send test telemetry (installers fit real devices now). Kept, shown only when needed: Retry failed registrations (when the summary counts
  failures), the row's Retry registration and the provisioning message under the badge
- [x] Record Assignment and Edit Device Details dialogs follow the design's classes and copy
  ("Select all" / "Clear selection", "Assign N devices", submit disabled until tenant, devices
  and confirmation are set). The stock list keeps its pager (server-paged); IMEI stays read-only
  (the update endpoint takes no IMEI)
- [x] Device Approval — a new version of an approved model reads **Waiting for Approval**,
  waiting rows sort first, the Model cell shows `vN` / "New version vN", Device Type filter uses
  the design's four types, export adds Version. Review dialog: description names the new
  version, Device Media always shown (empty copy), Security before Command Library, setup steps
  carry Send / Clock / Hand icons. The in-dialog "new version waiting" banner is gone (the
  description says it) — `DeviceModelApprovalTab.tsx`
- [x] Device Request — hand-rolled table (`requests/DeviceSetupRequestsTable.tsx`): TENANT ·
  Request Email · Quantity · Manufacturer/Model · Use Case · Status · Date Requested · Actions;
  badges Pending Review / Approved / Rejected (`getQueueStatusConfig`), with the stage (Awaiting Payment,
  Ready For Installation, …) in small text under Approved (`getApprovedStage`); search "Search
  organisation, email, use case or notes…"; `PlatformFilterPopover` Organisation;
  skeleton rows and the Cpu empty state. `DeviceSetupFilterPopover.tsx` and
  `deviceSetupColumns.tsx` deleted
- [~] The design's Priority filter is left out: Truckmoov does not rank device requests. The Manufacturer filter is gone (not in the design). Verify Payment and
  Assign Installer stay as row actions; the details dialog keeps its truckmoov sections (tracker,
  location, decisions, stock review, timeline, approval note)
- [x] Stock Waitlist — four `StatCard`s (Customers Waiting · Units Still Needed · Units Reserved ·
  Requests Fully Reserved), `rounded-2xl` card, `TableToolbar` (model + date-joined filters),
  `ExportButton`, columns Tenant · Reference · Manufacturer/Model · Requested · Reserved · Still
  Waiting · Status · Date Joined · Action; details dialog with Requested / Reserved / Still Waiting
  tiles and "Stock reserved" offers — `DeviceStockWaitlist.tsx`
- [~] 🔌 The API's waitlist is offer-and-pay, not reserve-before-approval: Reserved is `offered`,
  Requests Fully Reserved counts rows with nothing still waiting, statuses are the API's eight.
  Dropped: the Offers Awaiting Payment and Units Needing Manual Assignment KPIs and the Offered /
  Paid and Email Status columns (email status and resend stay in the dialog; the device partner app does manual assignment)

## 12. KYC Review — design app `/platform/kyc` (9 Dec 2026)

- [x] **KYC Review** sidebar entry (`FileCheck`, after Partners) → `/kyc` —
  `features/kyc/components/pages/KycReviewPage.tsx`. KPIs, KYC Review / Completed KYC Review tabs
  (`?tab=completed`), search, status and Submitted by / Date submitted filters, Export, and the
  review dialog (`?view=<type>:<id>`) with Approve and Reject (reason required).
- [x] The list is `GET /auth/system/device-partners/kyc` (`adminKycQueryOptions`), server-paged,
  with search, status and Submitted by (`subjectType`) sent to the server. KPIs come from its
  `summary`. Failed (`status=failed`: rejected by the registry checks) sits in the KYC Review tab
  and can still be approved; the dialog lists each check's label and verdict, Decided By reads
  System or the admin's email, and the partner logo is the detail's `logoUrl`. The dialog loads
  the partner detail or installer KYC for the fields and documents.
- [x] "All Status" sends both of the tab's statuses (`status=manual_review,failed` or
  `verified,rejected`); Date submitted goes to the server as `dateFrom`/`dateTo`; the phone is
  the list's `phone`.
- [~] 🔌 Channel partners have no API, so that Submitted by choice lists nothing. A pasted
  `?view=` link opens only when that row is on the loaded page.
- [~] Document file names open the document (the design has no way to); the installer ID document
  drops the design's "(Optional)" because the API requires it.

## 13. Devices page matched exactly — design app `/platform/devices` (9 Dec 2026)

- [x] Three tabs as the design: Assigned Devices, Device Approval, Stock Waitlist. The **Device
  Request** tab is removed; device requests are now only listed (read-only) on Order Management's
  `/device-provisioning`, so admins can no longer approve or reject them.
- [x] Assigned Devices: five KPIs (adds **Failed** = `summary.failedProvision`), design card,
  Cpu row icon, Failed status (tracking-network registration failed; the reason is the badge
  tooltip), dates as `dd/MM/yyyy, HH:mm:ss`. Removed: Record Assignment (and its dialog), Retry
  failed registrations, Retry registration, Send test telemetry.
- [x] The Failed status option sends `provisionStatus=failed` and pages on the server.
- [x] Device Approval: KPIs, card and `DataTable`; Manufacturer / Model in one column
  (`model · vN`), Cpu row icon, IMEI Number is the model's `sampleImei`.
- [x] Stock Waitlist: five KPIs (adds Failed Assignments), a **Failed Automatic Assignments** card
  (rows with status "Auto-assignment failed"; Device Partner is the `supplier`, else the
  `partners` that could supply the model) above the Stock Waitlist
  card, both on `DataTable`. The design's "sample records are labelled" wording is dropped
  (no sample records).

## 14. Billing matched exactly — design app `/platform/billing` (9 Dec 2026)

- [x] `/subscription` (`PlatformCommercialBilling.tsx`): the four KPI cards are gone (the design
  has none on any tab).
- [x] Chargeable Items → **Subscription Plans** card (`SubscriptionPlansTab.tsx`): one row per
  billing cycle, `<plan> (Monthly)` at the monthly price "per month" and `<plan> (Annual)` at the
  year-1 price "per year"; credit-card row icon, `DataTable`, icon actions View details / Edit
  subscription plan / Deactivate product (toggles at once, no confirmation, as the design does),
  "Showing N of N subscription plans". Removed: Add M2M License Plan, the `_RENEW` renewal rows,
  price editing and price history (`PlanFormDialog`, `PlanDetailsDialog`, `PriceChangeFields`,
  `priceChange.ts`, `LicensePlansTab` deleted).
- [x] View dialog (Subscription amount · Validity · Product ID, What is included, Created / Last
  updated) and Edit dialog (rhf + zod; name, description, what is included, validity, status;
  price read-only) in `SubscriptionPlanDialogs.tsx`.
- [~] 🔌 A plan has one name, description, inclusion list and active flag for both cycles, so an
  edit or toggle on one row changes both. The monthly row's validity is the plan's
  `monthlyValidityDays` (1-366), edited as "Monthly validity (days)".
- [x] Installation Price card: Enterprise Customer and Owner-Operator prices only, saved directly
  with "Save installation price" and a "Last updated" date. The Telecom Master SIM price field
  and the reason / effective-date dialog are removed (the SIM price is left unchanged on save).
- [x] Quotation History, Invoices and Payments History on `DataTable` (server-paged), credit-card
  row icon, the design's columns and wording.
- [x] Record dialogs rebuilt to the design (`BillingRecordDialog.tsx`, `PlanBreakdown.tsx`):
  devices × price = total box and "What makes up this plan"; invoices add issue / due date,
  linked quotation, delivery, totals and "Payment Method used"; payments add amount, date,
  method and linked quotation. Customer type, billing email, line-item table, tax totals and the
  payment provider / reconciliation fields are no longer shown.
- [x] A payment's "charged per device for … days" reads the breakdown's `validityDays`.

## 15. Settings matched exactly — design app `/platform/settings` (9 Dec 2026)

- [x] Six tabs as the design: My Profile, Platform Features, Display Defaults, Team & Access,
  Notifications, Support Preferences. The **Platform Profile** tab is removed (its panel is
  deleted); `/settings/platform-profile` redirects to My Profile. Platform name, contact address
  and logo can no longer be edited here; the support email still is, on Support Preferences.
- [x] Every settings card uses the design's card (`rounded-2xl surface-sleek`, `p-6`, `font-display`
  title) instead of the shared `Card`.
- [x] Team & Access: Account & Security gains **Portal Session Timeout** (15 minutes … 8 hours),
  saved to the platform-wide `security.sessionTimeoutMinutes`. Permission rows carry the design's
  shield row icon; cell tooltips use its wording ("Granted, role can perform this action").
- [x] Notifications: the Device Approvals event category is removed (not in the design).
- [x] My Profile description uses the design's wording.

## 16. Billing redesign — design app `/platform/billing` (16 Dec 2026)

Supersedes section 14 where they differ.

- [x] Every tab has four `KpiTile`s again. Chargeable Items: Subscription Billing Options /
  Active Billing Options (priced cycles across all / active plans), Enterprise and
  Owner-Operator Installation Price. Quotations: Total, Paid, Unpaid (filtered list totals).
  Invoices: Total, Paid, Unpaid (total − paid). Payments: Total, Payments Collected
  (`/billing/summary`), Successful, Failed.
- [x] Total Quoted Amount and Total Invoiced Amount come from `quotedNgn` / `invoicedNgn` on `/billing/summary` (invoiced leaves out cancelled invoices).
- [x] ~~Subscription plans are cards (`SubscriptionPlanCard.tsx`) with a Monthly / Annual toggle,
  "What's included", and View / Edit / Deactivate.~~ Superseded by §18: plans are a table again. Deactivate confirms first, in the design's words.
- [x] Plan form (`SubscriptionPlanDialogs.tsx`): name, description, features as free text (one
  per line), billing cycles (locked on edit), monthly and annual price, status. The feature
  picker, the renewal price and the price-change reason are gone. A new plan renews at its
  annual price; an edit leaves the stored renewal price alone.
- [x] Message Rates card (SMS / WhatsApp prices) removed from Chargeable Items: the design
  doesn't have it. Those prices can only be changed through the API for now.
- [x] Quotations and invoices read **Paid / Unpaid** (an invoice is Paid only when its status is
  `paid`). Columns follow the design: Subscription Plan, Installation, Total Amount; Amount Paid
  and Outstanding are gone; Due / Issue Date show 00:00.
- [x] The Installation column reads `installationNgn` on each row. The invoices Unpaid filter
  sends `status=unpaid` (not paid and not cancelled, overdue included).
- [x] Record dialogs: the summary box is Subscription plan `(Annual|Monthly) · price`, Devices
  requested, Installation (from the record's lines), and Total amount. Renewal invoices use the
  design's renewal wording. Invoice dialogs no longer show totals / paid / outstanding.

## 17. Change log 11 Dec 2026 — design app (16 Dec 2026)

From `FleetPro_Change_Log_11_Dec_2026.pdf`. Numbers are the change log's entry numbers.

### Support & Incident
- [x] #25 Tickets by Tenant is a table (`TicketsByTenantCard.tsx`): Tenant Name, Tenant Type,
  Tickets Lodged, Resolved, Unresolved, with search and a client CSV Export Data.
- [~] 🔌 Tickets Lodged and Resolved show `-`, and rows sort by unresolved: the dashboard's
  `topTenants` carries only the unresolved count per tenant.
- [x] #26 / #32 All Tickets drops the Reporter and With columns; search copy is "ID, title, or
  tenant". Manage still shows the reporter.
- [~] 🔌 The server CSV export and server search still include the reporter (and With).
- [x] #27 Escalation parties read "Device / SIM Connectivity" and "Device Partner / Installer"
  (cards and the escalation dropdown, admin and main). API values are unchanged.

### Installers & KYC
- [x] #21 View Installer Details (admin `InstallerProfileSheet.tsx` and the Device Partner
  `InstallerDetailsDialog.tsx`): Personal Information is Device Partner, First / Middle / Last
  Name, Email Address, Phone Number; Location and Service Areas adds Residential Address;
  Installer Capabilities is its own section; Working Schedule is gone; "Current Jobs". The admin
  Reports section only shows when the installer has reports.
- [x] The Device Partner edit form adds Middle Name (Optional) and drops the working schedule
  (the stored schedule is sent back unchanged).
- [~] 🔌 Residential Address shows `-` (no field); admin Middle Name shows `-` (`SystemInstaller`
  has no middle name).
- [x] #22 / #23 Installer KYC review: "Your Profile" with Profile Picture, Middle Name and Device
  Partner; "Service Area"; Installer Capabilities section; no Working Schedule; "Form of
  Identification".
- [~] 🔌 Profile Picture reads "Not provided" and Residential Address `-`: installer KYC has
  neither field.
- [ ] 🔌 #20 Approve / Reject blocked until every requested model is in stock: not built. The
  application detail has no per-model stock (`deviceRequests` carries no device model), so the
  gate would block every approval. Needs per-model requested vs available counts.

### Customer app (apps/main) — audit log
- [x] #18 Generate Report is removed from Settings → Audit Log; Export Data stays.
- [x] #17 The Role column (table and export) is hidden for **Owner-Operators**. The change log
  says "Enterprise only", but the design app shows Role for Enterprise Admin and hides it for
  Owner-Operator, so we follow the design.
- [x] #19 No "Demo activity data" badge existed, so nothing to remove.

### Customer app (apps/main) — insights
- [x] #3 / #5 A "Vehicle quick insights" / "Driver quick insights" section heads the performance
  table ("The figures behind this page, one row per …"). Page titles stay Vehicle / Driver Insights.
- [x] #6 Vehicle Performance: columns Vehicle, Distance Covered, Engine Hours, Engine Idling,
  Average Speed, Trips, Top Focus; range dropdowns for Distance Covered, Engine Hours, Idle Time
  (0–20 / 20–50 / 50–70 / 70–100%), Average Speed and Trips (`insightBands.ts`).
- [x] #7 Driver Performance: columns Driver Name, Performance Score, Total Driving Time, Total
  Trips Completed, Total Idle Time; Performance Score bands 0–20 … 80–100 replace Rating, plus
  Driving Time, Trips Completed and Idle Time ranges. The trend select is gone.
- [ ] The rest of the design's insights page (Performance Overview, Top Performers, Road Habits…)
  differs from ours and is outside the change log.

### Customer app (apps/main) — settings
- [x] #10 / #12 Owner-Operator Profile Details: First Name, Middle Name (Optional), Last Name,
  Email Address, Phone Number, Address (one-row field), State, City. The name is still stored
  as one full name: the form splits it and joins it back on save. Billing Email is hidden for
  Owner-Operators, as in the design.
- [~] 🔌 State and City are disabled: organization settings have no state or city.
- [x] #11 Account & Security has a Save Changes button, disabled until the two-factor switch or
  the session timeout changes. Saving writes the timeout; a two-factor change opens the existing
  enable / disable dialog (it needs a code). The design shows no audit-logging option.

### Customer app (apps/main) — billing
_Superseded by "Customer billing — final decisions (17 Dec 2026)" below where they differ._
- [x] #8 The design no longer has an "Enable Auto-Renewal" button: the "Auto-renew from wallet"
  switch (already live) is the control, and the plan card's Renewal tile became an Auto-Renewal
  tile (Enabled / Disabled). 🔌 Card or bank auto-renewal waits on MPG.
- [x] #15 Overview charts are Current Subscription Payment (the licence's invoice at full price)
  and Current Subscription Validity (days elapsed / remaining, shown once that invoice is paid).
  They replace Invoiced vs Paid, Spend by Charge Type and Outstanding Balance Trend. The design's
  "sample billing records" line is left out: ours is live data.
- [x] #16 The full-payment notice sits under every billing tab's heading. Invoices lose Paid and
  Outstanding (table, detail, PDF); part-paid invoices read Pending; plan summaries add "Full
  payment is required…"; the payment detail says "Invoice total X. Full payment is required…".
  The plan column header reads Subscription plan, as in the design.
- [~] 🔌 The server's Pending filter means nothing paid, so an older part-paid invoice lists only
  under All statuses.

### Customer app (apps/main) — trips, live map, analytics
- [x] #9 An in-progress trip's average speed shows "—" in the trips tables and their exports
  (`features/fleet/utils/tripSpeed.ts`).
- [x] #13 The expanded live map shows a "Collapse map" pill above the map controls, and Escape
  collapses it. Zoom is unchanged.
- [x] #14 Analytics opens on Fleet Utilization (`/analytics`), then Compliance Audit, Financials
  (`/analytics/financials`, was the index as "Profit & Loss") and Operations & Safety, as in the
  design. `/analytics/fleet-utilization` redirects to `/analytics`; roles that can't see Fleet
  Utilization still land on their first visible tab.

### Installer app — KYC
- [x] #23 Installer KYC covers Your Profile, Location and Service Areas, and Identification only.
  The capabilities picker and the Working Schedule card are gone (hours stay in Profile → Work
  Preferences); the KYC body no longer sends `capabilities`, `workingDays` or `timeSlots`.
- [~] 🔌 If the API still requires those fields to submit KYC, submitting fails: needs a backend change.

### Installer app — installations
- [x] #28 The Devices tab has an Actions column with View details, opening the device's details
  (`data-testid="device-details-dialog"`): device details, its Device Setup (installation under way
  only) and its model's Device Installation & Setup guide (`DeviceGuideSection`). The page-level
  Device Setup and Device Installation & Setup cards are gone; guides for models with no unit on
  the job no longer show.
- [~] 🔌 The design keeps partner-assigned installations unchanged, but the API can't tell them
  from platform-assigned ones, so every job gets this.
- [x] #29 On an installation under way, Installation Units opens with Device Setup Progress
  (confirmed of total, progress bar, counts; Set Up All and Retry All Failed for more than one
  device) and the Vehicles and Devices tabs gain a Device Setup column. Completed reports show
  the same column from the recorded result, "—" where none was recorded.
- [x] #30 / #31 Vehicle cells show make and model over the registration; Device attached and
  Device to fit show manufacturer and model over the IMEI, never the device ID or name.
- [ ] Not checked in a browser: both local installer accounts are unverified, so no job opens.

## 18. Billing final decisions — design app `/platform/billing` (17 Dec 2026)

Supersedes sections 14 and 16 where they differ. Source: the design app and
`Fleet_Pro_Final_Billing_Decisions_16_Dec_2026.pdf` sections 2, 3, 4 and 6.

- [x] Five tabs: Chargeable Items, **Feature Catalogue** (new), Quotation History, Invoices,
  Payments History. Card headers carry one description line.
- [x] Chargeable Items: KPIs Total / Active / Draft Plans. Subscription Plans is a `DataTable`
  (Plan Name · Monthly · Annual · Status · Actions), no Export, with View · Edit ·
  Activate (green) / Deactivate (red), each confirmed. `SubscriptionPlanCard` is deleted.
- [x] One five-step editor for Add and Edit (`SubscriptionPlanDialogs.tsx`): General ·
  Pricing & billing · Features · Service rules · Review, numbered stepper, Discard changes /
  Back / Next / save. Monthly and annual checkboxes map to a null or set price; features are
  ticked from `GET /billing/plan-features` and saved as the plan's `components`.
- [x] **Device & Service Pricing** (`DeviceServicePricingCard.tsx`) replaces the Installation
  and Delivery price cards: Tracking device and Device installation (one fee, saved as both the
  enterprise and owner-operator installation price).
- [x] Feature Catalogue (`FeatureCatalogueTab.tsx`, `FeatureDialogs.tsx`): KPIs, table, Export,
  Add / Edit Feature (name, duplicate check, name locked while a plan lists it), View with the
  plans that list it. Plan counts come from each plan's `components`.
- [x] Quotation History: plain number cell, Devices Requested as a number, row Export downloads
  the quotation's line items. Invoices: Delivery and Linked Quotation columns removed, Issue Date
  before Due Date, row View Invoice + Download (PDF, `invoicePdf.ts`). Payments: Payment Date is
  the paid time only.
- [x] Detail windows (`ChargeSummary.tsx`): quotations and invoices use the onboarding quotation
  summary (plan "(Annual)/(Monthly)", charge lines, discount, subtotal, VAT, grand total);
  quotations list Date issued, Due date, Status, Related payment / invoice (dash while Unpaid);
  invoices show the payment method only once paid, and Download Invoice; payments keep their
  facts and the charge summary. "What makes up this plan" is gone (`PlanBreakdown.tsx` deleted).
- [x] Now live: Draft status (KPI, filter, editor); annual discount; included monthly data and
  top-up; grace period, auto-renewal and reminder interval per plan (recorded only); feature
  category, description, creation date and active / inactive state; quotation and invoice
  Installation columns.
- [~] 🔌 Still `-`: the tracking device price and its Save, and the tracking-device charge in
  summaries (no device line kind). Plans are priced per device today.
- [ ] Not checked in a browser in this pass.

### Customer billing — final decisions (17 Dec 2026)

From `Fleet_Pro_Final_Billing_Decisions_16_Dec_2026.pdf` §1, §4–6 and the design app's `/admin/subscription`.
Files: `apps/main/src/features/billing/**`.
- [x] Overview heading "Subscription Overview". The plan card shows the plan's own name, an
  Active / Expired badge only, the plan price for the cycle, the design's renewal notice (inside the
  7-day window or after expiry), and Billing cycle / Started on / Expires on / Subscription covers
  ("Platform licence, Data and SIM connectivity") / Auto-Renewal. Devices covered and the
  per-device captions are gone.
- [x] Billing Cycle, Renew Subscription (hidden while auto-renewal is on) and Auto-Renewal rows sit
  inside the plan card. Renew pays the server's renewal invoice (`renewalInvoiceId`), plan only.
- [x] Enable / Manage Auto-Renewal is a button backed by the live wallet auto-renew setting
  (`/auth/billing/auto-renew`), with a confirm dialog; the old switch is gone. The card copy says
  wallet, not saved payment details. 🔌 Card or bank auto-renewal waits on MPG.
- [~] 🔌 Change billing cycle is disabled: no endpoint schedules a cycle change.
- [x] Subscription Activity (was Billing Activity) adds a Billing cycle column. 🔌 It shows `-`:
  activity rows carry no cycle. The API's events are broader than the design's subscription events.
- [x] Every full-payment notice is gone (layout, plan summaries, payment detail).
- [x] Tables, no customer column: Quotations (Quotation Number … Payment Status Paid/Unpaid … Date,
  Export Data, Paid/Unpaid status and a Date Created filter), Invoices (… Status, Issue Date, Due
  Date; View Invoice + Download), Payments (… Linked Quotation, Devices Requested … Payment Date;
  View + Receipt for successful payments). Dates show the time.
- [~] 🔌 Installation shows `-` in the quotation and invoice tables: list rows carry no
  installation amount. Unpaid and Date Created narrow the loaded page only (the server filters one
  exact status and no dates).
- [x] Pay buttons left the invoices table and invoice window (the design has none); unpaid
  quotations get Make Payment, which pays the linked invoice, disabled when there is none.
- [x] Detail windows: onboarding-style quotation summary (plan "(Monthly/Annual)", "<plan> plan"
  charge line, devices, installation, discount, subtotal, VAT, grand total); quotation fields Date
  issued, Due date (linked invoice, else "Not set"), Status, Related payment / invoice (dash while
  Unpaid); invoice summary, Issue / Due date, Payment method only after a recorded payment,
  Download Invoice; payment Amount / Payment date / Method / Linked quotation, charge summary,
  Download Receipt. "What makes up this plan" and the charge breakdown table are gone.
- [~] 🔌 The tracking-device charge reads `-` in the summaries: `BillingLine` has no device kind.

### Onboarding plan picker — final decisions (17 Dec 2026)

- [x] Landing `SubscriptionPlanSection.tsx` and main `shared/components/ui/SubscriptionPlanCard.tsx`
  (`/apply`, subscription onboarding): one Monthly / Annual switch for all plans, plans side by side,
  and the note that the tracking device is not part of the plan.
- [x] The fallback inclusions (`FLEET_SUBSCRIPTION.features` in app-core) no longer list the
  tracking device; the unused `SUBSCRIPTION_COVERS` moved into main billing.
- [~] 🔌 Device price in that note reads `-`: no `devicePriceNgn` on
  `GET /auth/onboarding/applications/m2m-plans`.
- [ ] Data: the live plans still list "GPS tracking device" and "Driving behaviour monitoring" as
  features. Remove them from the plans in admin Feature Catalogue / plan editor (data, not code).
