# GET_FORM_DESIGN

What to do when asked to make a page in `apps/main`, `apps/admin` or
`apps/installer` **look like a page in the design app**.

The design app is **<https://fleetflow-pro-fork.vercel.app/>**. It is the Figma
for all three apps. When a page here and the design app disagree, the design app
wins.

Requests that trigger this doc:

- "Make `/drivers` look like the design app's Driver Management page."
- "This page should match `<design app URL>`."
- "Port / mirror / copy the design of X."

[page-parity.md](page-parity.md) holds the mechanics of a port (which design-app
folder maps to which app, the import rewrite, removing the `DashboardLayout`
wrapper, how to handle mock data). This doc sets the standard the result must
meet and the loop that proves it.

## The standard: a match down to the core

The result is **the same page**, not one that looks similar. Match every visible
and interactive detail:

| Area | Must match |
|---|---|
| Page body | Heading copy, subtitle, the buttons in the heading and their icons, spacing, card layout, grid breakpoints |
| KPI / stat tiles | How many, their order, labels, icons, icon-chip tints, value formatting |
| Tabs | The set of tabs, labels, order, which tab opens first, badges and counts on tabs, and what each tab shows |
| Forms | Every field, in order: label text, placeholder, input type, select options, default value, helper text, required marks, the layout (columns, sections, separators), button labels and where they sit |
| Validation | The messages and rules the design shows (min lengths, formats, required) |
| Tables | Every column in order, header text, cell rendering (chips, two-line cells, badges, avatars, truncation), the row actions menu, and the empty / loading / error states |
| Filters | Search placeholder, the select options, filter popover fields, Apply / Show All, the count of active filters |
| Dialogs and sheets | All of them, opened from the same triggers, with the same content |
| Themes | Dark (the default here) **and** light |

### Exactly means exactly

- **Nothing extra.** If the design doesn't show a column, button, menu item, tab
  or field, the page doesn't have it, even when it works today. Remove buttons
  and row actions the design leaves out (an "Add" button, Edit, Suspend), and
  delete code that nothing uses any more.
- **Nothing missing.** If the design shows it, the page shows it, even when the
  API can't back it yet:
  - **A column or field with no API data** renders `-` (a plain hyphen), and the
    code gets a `// ponytail:` comment naming the missing field.
  - **An action with no endpoint** (a menu item, a button) is shown **disabled**,
    with a `// ponytail:` comment naming the endpoint it needs.
- **The design's wording**, including headings, labels, option text, status
  labels ("Invited", not "Invitation Sent") and empty-state copy. The one
  exception is an obvious typo in the design ("KYC STAUS"): fix it and list it
  in the report.

Copy `className` strings verbatim from the design app's DOM. The tokens in
`packages/reusables/src/index.css` are identical to the design app's, so a copied
class renders the same here. A parity port never edits CSS or
`tailwind.config.ts`: if a colour is wrong, the markup is wrong.

## How it is built here

The look is copied. Two parts of the build are not:

### Forms use react-hook-form and zod

Whatever the design app does internally (`useState` per field, uncontrolled
inputs, no validation), the port's forms follow [forms.md](forms.md):

- a zod schema, with the type inferred from it (`z.infer`)
- `useForm({ resolver: zodResolver(schema), defaultValues })`
- `<Form {...form}>`, then `FormField` → `FormItem` → `FormLabel` →
  `FormControl` → the input → `FormMessage`
- `FormLabel required` on every field the schema requires (never a hand-typed `*`)
- an exported `*_FORM_ID` constant when the submit button sits outside the
  `<form>` (a dialog footer, for example)
- submission through a React Query mutation from `packages/api`, with the
  `Button`'s `loading` state

The rendered form must still look exactly like the design: keep the design's
`className`s on the `FormItem`, `FormLabel` and inputs, its grid, and its button
placement. Validation messages go under the field through `FormMessage`. If the
design shows a different message, use its wording in the zod schema.

### Tables use `DataTable`

Every table renders through `DataTable`
(`packages/reusables/src/components/shadcn/data-table.tsx`). This includes
tables the design app builds by hand with `<Table>` or `<table>`. **This replaces
the hand-rolled-table exception in [page-parity.md](page-parity.md#override-note)
for new ports.**

Map the design table onto `DataTable` like this:

| Design app | `DataTable` |
|---|---|
| Each `<TableHead>` + `<TableCell>` pair | One `ColumnDef`: `header` = the heading text, `cell` = the design's cell JSX copied verbatim |
| A `className` on a column's header or cells | `meta: { className: "…" }` on the column |
| Long text | Never wraps: `DataTable` forces one line. Truncate with `meta: { className: "max-w-[…] truncate" }` plus a `title`, even if the design wraps it |
| Row actions menu | A last column whose `cell` renders the design's `DropdownMenu` (same items, order, separators, `text-destructive`) |
| Clickable rows | `onRowClick` |
| Row tint or highlight | `rowClassName` |
| Loading skeleton / error / empty | `isLoading`, `isError` + `onRetry`, `emptyState`, `filteredEmptyState` + `hasActiveFilters`, with the design's copy and CTA |
| Description line under the headings | `headerNote` |
| Pagination | `pagination` from `useServerPagination` or `useBatchedQuery`, or omit it to page on the client. See [design.md → Every table is paginated](design.md#every-table-is-paginated) |

Pass the design's `className` for the `<Table>` through `className`. Wrap the
table in the same `Card` / `CardHeader` / toolbar markup the design uses.

### Everything else follows the codebase

- Data comes from `packages/api` ([api.md](api.md)). Fields with no endpoint show
  `-` and are marked `// ponytail:`. Don't copy the design app's mock values into
  a live page; they would read as real data.
- Files go where [file-structure.md](file-structure.md) puts them: the page in
  `features/<feature>/components/pages/`, dialogs and sheets in `components/ui/`,
  forms in `components/forms/`.
- Dates go through `time-utils` ([time-utils.md](time-utils.md)).
- Semantic tokens only, no hardcoded colours.
- The top-bar title comes from `sidebarNav.ts` (see
  [design.md → One route, one name](design.md#one-route-one-name)).

## Verify with Playwright MCP, then repeat until it matches

A port is not done when it renders. It is done when the two pages match. Don't
judge it by eye from the code.

1. **Start this repo's app.** `apps/main` on `:3001`, `apps/admin` on `:3002`,
   `apps/installer` on `:3003`. Sign in as a role that can see the page.
2. **Open the design page** in Playwright MCP at
   `https://fleetflow-pro-fork.vercel.app/<route>` (it uses role-namespaced
   routes such as `/admin/drivers` and `/platform/tenants`; see
   [page-parity.md §1](page-parity.md#1-find-the-reference-page)). Use the same
   viewport size for both pages, 1440×900 for example.
3. **Read before writing.** Take a snapshot of the design page and read its DOM
   (`outerHTML` of the region) to get the exact markup and classes. Open every
   tab, dialog, sheet, dropdown and filter popover, and read those too.
4. **Build or change the page** here.
5. **Compare** with screenshots of both pages, one area at a time:
   - the page at first load
   - every tab
   - every form, empty and then after a submit with errors
   - every table: rows, empty state, loading
   - every dialog, sheet, row-action menu and filter popover, opened
   - dark mode and light mode
6. **Something differs?** Fix the markup, reload, take the screenshots again
   and compare again. **Repeat until nothing differs.** Write down each
   difference you fix so the report can list it.
7. **Clean up.** Save screenshots in the session scratchpad, never in the repo,
   and delete them when the page matches.

If Playwright MCP won't connect, or an app or the design app won't load, stop and
say so. Never report a page as matching when the loop didn't run.

### Checklist

- [ ] Heading, subtitle, buttons in the heading
- [ ] KPI tiles: count, order, labels, icons, tints
- [ ] Tabs: count, labels, order, default tab, the content of each tab
- [ ] Forms: fields, order, labels, placeholders, options, defaults, layout, buttons
- [ ] Forms: required marks and validation messages (react-hook-form + zod)
- [ ] Tables: columns, headers, cell rendering, row actions (through `DataTable`)
- [ ] Filters: search placeholder, select options, popover, Apply / Show All
- [ ] Empty state: nothing yet (with its CTA)
- [ ] Empty state: nothing matches the filters
- [ ] Loading and error states
- [ ] Dialogs and sheets: all there, opened from the right triggers
- [ ] Nothing the design lacks; fields with no API data show `-`, actions with no endpoint are disabled
- [ ] Dark mode and light mode

## Report back

When the loop ends, state:

- **Verified with Playwright MCP**: which pages and states were compared, or why
  they weren't.
- **Differences fixed** during the loop.
- **Removed**: buttons, actions and columns taken out because the design doesn't
  have them.
- **Deliberate differences**: anything that can't match yet and why (a design
  typo fixed, a filter with nothing to filter on).
- **Shown as `-` or disabled**: each field and action with no API behind it.
- **Fields with no API behind them**: what endpoint would make them live.
