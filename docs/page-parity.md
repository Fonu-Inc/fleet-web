# Page Parity

How to make a page in this repo look like its counterpart in the **design app**.

> The standard a port must meet (a match down to the core, forms in
> react-hook-form + zod, tables through `DataTable`) and the Playwright
> verify-and-repeat loop are in [GET_FORM_DESIGN.md](GET_FORM_DESIGN.md).

The **design app** at **`https://fleetflow-pro-fork.vercel.app/`** is the source
of truth for the UI (the "Figma") of `apps/main`, `apps/admin` and
`apps/installer`. When a page here and the design app disagree, the design app
wins. Check it before changing UI in any of those three apps.

A local copy of the source sits beside this repo and is handy for reading
`className`s and component code. If it differs from the deployed design app,
follow the deployed app. (The copy is not always checked out; when it is
missing, read the markup from the deployed app's DOM with Playwright.)

```
Telconix-limited/
  fleetflow-pro-main/   ← local source copy (http://localhost:8080)
  truckmoov-web/        ← this repo (the target)
```

When the request is *"make `/drivers` look like fleetflow"*, *"mirror the fleetflow
page"*, or *"port X"*, it means: **the screen must match the reference detail for
detail** — tabs, table columns, cell formatting, row actions, filters, dialogs,
empty states. Not "similar in spirit". The same page.

> **This doc overrides [file-structure.md](file-structure.md) and parts of
> [design.md](design.md) — but only for parity ports.** See
> [Override note](#override-note). Net-new pages still follow `design.md`.

## The one fact that makes this easy

`packages/reusables/src/index.css` is a fork of fleetflow's `src/index.css` with
**identical token values on identical line numbers** (`--primary: 45 100% 45%`,
`--radius: 0.875rem`, the whole `sidebar-*` set, `--chart-1..5`). Diffing the two
files turns up only trailing whitespace and one reworded comment — **not a single
differing token value**.

So: **a `className` copied from fleetflow renders identically here.**

Two consequences:

- A parity port **never edits CSS or `tailwind.config.ts`**. If a colour looks
  wrong, the markup is wrong — not the token.
- Copy `className` strings **verbatim**. Don't "improve" `bg-card/50` into
  `bg-card`, don't re-order utilities, don't swap a token for one you'd have
  picked yourself.

> **Installer portal.** `apps/installer` (:3003) also follows the design app.
> The local fleetflow copy's installer pages are out of date, so copy
> `className`s from the design app's rendered DOM (Playwright → `outerHTML`).
> The older demo at `https://appdemo.truckmoov.com/installer` is no longer the
> reference.
>
> Some design-app Settings controls have no installer API field yet. They are
> shown but not saved, and each is marked `ponytail:` in code: Local Government
> Area, Default Language, Portal Session Timeout and the photo's Remove button
> (shown disabled). Work Preferences departs from the design on purpose: it shows
> the working days and time slots, read-only, as the device partner set them. Support's ticket filter sends
> one priority or category to the server; several, and the date range, narrow
> the loaded page. The ticket dialog's Conversation reply is disabled (no
> endpoint). Wire them to `packages/api` when the backend adds them.
>
> The job pages (`/jobs`, `/jobs/:jobId`) follow the same rule. Date Created,
> Site Contact Name on the detail page, the cancellation reason, the device-model
> guide (`DeviceGuideCard`) and the Report Issue "Affected Area" field have no API
> field yet (Affected Area is sent inside the description). Device Setup is driven
> by device verification; the design's per-device IMEI link, steps, troubleshooting
> and Send It Myself are left out until the API supports them. Each is marked
> `ponytail:`. "Getting There" on an accepted job is our own approved addition, not in the
> design app: a planning snapshot with no live guidance (it only notices the arrival and starts the fitting) and no outside map, call or message
> links. The design's `/installer/partner-jobs/:jobId` page is not ported: it
> is a demo of partner-store jobs, and real installer jobs all open at `/jobs/:jobId`.
> The job page's photos go further than the design app: `JobPhotos` is the one photo grid (open a
> photo larger, step through that vehicle's photos). `EvidenceCard` adds upload and a confirmed
> delete while the job is in progress or paused by an issue; `InstallationReportCard` shows the same
> grid read-only on a completed job.

> **Live map (`apps/main` `/map`).** The vehicle card in the Search vehicles panel and the marker
> popup follow the design's vehicle summary (`features/map/components/ui/VehiclePin.tsx`, values
> from `pinSummary` in `features/map/lib/vehicleDetails.ts`). The popup is that summary rendered
> to static HTML on the `owner-tracking-popup` surface (styled in `index.css`, as in the design).
> An open panel takes its 320px from the map instead of covering it. Deliberate differences:
> Average speed is today's distance over today's driving time (`ponytail:`: the API has no
> per-journey average); Location is the coordinates, because there is no place-name lookup;
> History opens our own history panel with playback, not the design's Trip Details dialog; the
> expanded card keeps the last zone crossing, an alarm and the fuel level under Location; the
> Google Maps action uses a directions icon, because the design's logo image fails to load (404).

## 1. Find the reference page

Fleetflow keeps every role in one app under `src/pages/<role>/`. This repo splits
them across two. Map by **role folder**:

| Fleetflow folder | Target app | Port |
|---|---|---|
| `src/pages/platform/*` | `apps/admin` | 3002 |
| `src/pages/admin/*` | `apps/main` | 3001 |
| `src/pages/dispatcher/*`, `supervisor/*`, `owner-operator/*`, `installer/*`, `enterprise/*`, `aggregator/*`, `driver/*` | `apps/main` | 3001 |
| `src/pages/Index.tsx`, marketing pages | `apps/landing-page` | 3000 |

**Match by page identity, not by URL.** Route paths differ — fleetflow namespaces
by role (`/admin/drivers`, `/platform/tenants`), this repo does not (`/drivers`).
Fleetflow's `/admin/drivers` is this repo's `/drivers`.

The reference page may also be split: fleetflow pages compose dialogs and sheets
from `src/components/<domain>/`. Read those too — they are part of the page.

## 2. Copy verbatim

Everything that is visible or interactive:

- **Structure** — the JSX tree, nesting, and every `className` on it.
- **KPI/stat row** — tile count, order, labels, icons, icon-chip tints
  (`bg-primary/10`, `bg-success/10`, …), and the grid classes.
- **Tabs** — same set, same order, same labels. Including Radix `Tabs`
  (`TabsList`/`TabsTrigger`/`TabsContent`) if that is what the reference uses.
- **Table** — every column, in order, with the same headers and the same cell
  rendering: mono chips, two-line composite cells, icon tiles, truncation,
  `title` attributes, badge colour lookup maps, thresholds (e.g. signal
  `>70` / `>40`). Including a hand-rolled `<table>` if that is what the
  reference uses.
- **Row actions** — the same `DropdownMenu` items, in the same order, with the
  same separators, icons, permission gating, and `className="text-destructive"`
  on destructive items.
- **Filters** — search placeholder, status `Select` options, filter popover
  fields and their options, the Apply / Show All footer, the active-count badge.
- **States** — loading, error, **both** empty states (the "nothing yet, here's
  the first action" one and the "nothing matches your filters" one).
- **Dialogs and sheets** mounted at the bottom of the page, and any footer panels.
- **Mock/demo data arrays** — see [§3 Data](#data).

## 3. The four mechanical edits

These are the only things that change. Everything else is a copy.

### Layout — strip the wrapper

**This is the one that breaks at runtime if you miss it.**

Fleetflow pages wrap themselves in the layout and pass a title:

```tsx
// fleetflow — src/pages/admin/DriverManagement.tsx:314
return (
  <DashboardLayout title="Driver Management">
    …
  </DashboardLayout>
);
```

Here, `DashboardLayout` is a **pathless route** in `shared/lib/route.tsx` that
mounts once and survives navigation, and the top-bar title comes from
`sidebarNav.ts`. A page returns **content only**:

```tsx
// this repo
return (
  <div className="space-y-6">
    …
  </div>
);
```

Keeping the wrapper renders a second sidebar and header inside the first.

So:

1. Delete the `<DashboardLayout>` wrapper and its import.
2. Check `features/dashboard/utils/sidebarNav.ts` for the route's entry. Its
   `label` **is** the top-bar heading — see
   [design.md → One route, one name](design.md#one-route-one-name).

   **If the existing label differs from fleetflow's title, keep the existing
   label.** It is also the sidebar link text and may have `labelByRole`
   overrides, so changing it renames the page everywhere for every role — a
   wider change than the port. Example: `/sims` is `label: "IoT SIMS"` here
   while fleetflow's page says `"IoT SIM Management"`; leave it. Flag the
   mismatch in the report-back and let it be decided separately.

   If there is genuinely **no** entry for the route, the page has no top-bar
   title by design — name it in the page body, as `/help` and the onboarding
   steps do.
3. Fleetflow's `subtitle` prop has no equivalent here. Drop it, or render it in
   the page body as `<p className="text-muted-foreground">` if it carries real
   information.

### Imports — one path rewrite

Primitives have the same names and the same APIs; only the path differs:

| Fleetflow | This repo |
|---|---|
| `@/components/ui/*` | `@/components/shadcn/*` |
| `@/lib/utils` | `@/lib/utils` (unchanged — aliased into reusables) |

`lucide-react`, `sonner`, `date-fns`, `recharts`, `@tanstack/react-table` are
unchanged. `TableToolbar`, `ExportButton`, `platform-filter-popover`,
`chart-date-filter` exist in both — same names, new path.

Anything fleetflow-only (`fonu-sdk`, `jssip`, `@supabase/supabase-js`,
`mermaid`) has **no equivalent here** and must not be added. If the page depends
on it, say so in the report-back rather than installing it.

### File placement

Feature-based, per [file-structure.md](file-structure.md):

```
apps/<main|admin>/src/features/<feature>/components/
  pages/   <Name>Page.tsx     ← the route-level screen
  ui/                         ← its dialogs, sheets, panels
```

Never add to `src/pages/` or `src/components/` — those are unmigrated legacy,
not a destination. Name the file `<Name>Page.tsx`, matching the existing pages in
that feature.

Route it in `shared/lib/route.tsx` with `lazy`, the way its siblings are routed.

### Data

Fleetflow talks to Supabase directly from the page and uses its own `src/hooks/*`.
**Neither exists here.** Never call Supabase from this repo — all HTTP lives in
`packages/api` ([api.md](api.md)).

Three cases:

1. **The page already exists here and is wired** (common — e.g. `DriversPage.tsx`
   already uses `useDrivers` from `@truckmoov/api/fleet`). **Keep the working
   data wiring.** You are reskinning: change the markup, keep the queries and
   mutations. Do not replace live data with mock arrays.
2. **The field has an API equivalent.** Wire it via `packages/api`.
3. **The field has no backing.** Show it with `-` in place of the value, and
   mark it so it is greppable when the endpoint lands. An action with no
   endpoint is shown disabled. See
   [GET_FORM_DESIGN.md → Exactly means exactly](GET_FORM_DESIGN.md#exactly-means-exactly).

```tsx
// ponytail: the installer API sends no company name yet
cell: () => "-",
```

Do not invent data beyond what the reference shows. If fleetflow displays a
column, port it; if it doesn't, don't add one. Older ports kept fleetflow's mock
arrays (marked `// ponytail: mock data from fleetflow parity port`); new ports
don't.

## 4. Report back

After a port, state plainly:

- **Mock data left in place** — file + const name for each, so they can be found.
- **Fields with no API backing** — what would need an endpoint to go live.
- **Anything deliberately skipped or changed**, and why (e.g. a fleetflow-only
  dependency).
- **Parity verified with Playwright MCP** — or why not (server down, MCP
  unavailable).

Don't quietly fake a number, and don't quietly drop a column.

## 5. Parity checklist — verify with Playwright MCP

Don't eyeball this. Drive both pages with **Playwright MCP** and compare:

1. Both dev servers must be running — reference at `http://localhost:8080` (its
   namespaced route, e.g. `/admin/drivers`), this repo at `:3001`/`:3002` (e.g.
   `/drivers`).
2. Navigate to each, screenshot each, and walk the list below against the pair.
3. **Any mismatch → fix the markup → re-navigate, re-screenshot, compare again.
   Repeat until every item matches.** The port is done when the screenshots
   agree, not when the page first renders.

If Playwright MCP won't connect or a server isn't up, say so in the report-back —
don't call parity verified when it wasn't.

- [ ] KPI tiles: count, order, labels, icons, tints
- [ ] Tabs: count, labels, order, default tab
- [ ] Table columns: count, order, header text
- [ ] Cell formatting: chips, two-line cells, badges, thresholds, date formats
- [ ] Row actions: items, order, separators, destructive styling, gating
- [ ] Filters: search placeholder, status options, popover fields, Apply/Show All
- [ ] Empty state — nothing yet (with its CTA)
- [ ] Empty state — nothing matches filters
- [ ] Loading state and error state
- [ ] Dialogs/sheets: all present and opening from the right triggers
- [ ] **Dark mode and light mode** — dark is the default here; check both

Once it all matches, **delete every screenshot the loop took**. They're scratch —
take them in the session scratchpad, not the repo, and leave none behind.

## Override note

This doc deliberately overrides two standing conventions, **for parity ports only**:

| Convention | Normally | During a parity port |
|---|---|---|
| [file-structure.md](file-structure.md) — "mock data are not part of this architecture" | No mock data | Older ports kept marked mock data; new ports show `-` instead |
| [design.md](design.md) — tables render through `DataTable` | `DataTable` + `useBatchedQuery` | Older ports kept a hand-rolled `<table>`. **New ports use `DataTable`** and copy the design's cells into its columns: see [GET_FORM_DESIGN.md](GET_FORM_DESIGN.md#tables-use-datatable) |
| [design.md](design.md) — tabs are routes, not Radix `Tabs` | Route-based tab bar | Radix `Tabs` is kept if the reference uses it |

The trade is deliberate: exact visual parity now, convergence later. The ported
page is a **faithful copy of the reference**, so don't "fix" one back to
convention as a drive-by — that reintroduces the drift this doc exists to stop.
Converting a ported page to `DataTable`/route-tabs/live data is its own task,
done on purpose.

Everything **not** listed above still applies — semantic tokens only, no
hardcoded colours, feature-based file placement, `packages/api` for all HTTP.

## Worked example

`fleetflow-pro-main/src/pages/admin/DriverManagement.tsx` (822 lines) →
`apps/main/src/features/drivers/components/pages/DriversPage.tsx`

Role folder `admin/` → `apps/main`. Page identity "Driver Management" → the
existing `/drivers` route, which already has an entry in `sidebarNav.ts:131`
(`label: "Drivers"`, with `labelByRole` overrides for `ENTERPRISE_ADMIN` and
`OWNER_OPERATOR`) and is routed lazily at `route.tsx:427`.

**Layout:**

```diff
- import { DashboardLayout } from "@/components/layout/DashboardLayout";
-
- return (
-   <DashboardLayout title="Driver Management">
-     <div className="space-y-6">…</div>
-   </DashboardLayout>
- );
+ return (
+   <div className="space-y-6">…</div>
+ );
```

The title is already covered by the nav entry, so nothing replaces it.

**Imports:**

```diff
- import { Badge } from "@/components/ui/badge";
- import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
- import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
+ import { Badge } from "@/components/shadcn/badge";
+ import { Card, CardContent, CardHeader, CardTitle } from "@/components/shadcn/card";
+ import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/shadcn/tabs";
```

**Data:** `DriversPage.tsx` is already wired to `useDrivers` / `useCreateDriver` /
`useUpdateDriver` from `@truckmoov/api/fleet` — case 1. Keep all of it; port the
markup around it. Fleetflow's behaviour-score and IVR panels have no endpoint —
port them with their mock arrays, marked, and list them in the report-back.
