# Time utils

**Every function that deals with time lives in one file:**

```text
packages/app-core/src/utils/time-utils.ts
```

```tsx
import { formatDate, formatRelative } from "@truckmoov/app-core/utils/time-utils"
```

## The rule

Whenever you need to format, parse, compare, shift or measure a date, a time or
a duration:

1. **Look in `time-utils.ts` first.** It probably already has what you need.
2. **If it does, import it.** Do not write your own version next to the code
   that needs it.
3. **If it does not, add it to `time-utils.ts`** and import it from there — so
   the next person to need it finds it instead of writing a third copy.

Never write time logic anywhere else. In practice that means, outside
`time-utils.ts`, no:

- `date-fns` imports
- `new Date(...)` used for formatting or comparison
- `toLocaleDateString` / `toLocaleTimeString` / `Intl.DateTimeFormat`
- millisecond arithmetic — `Date.now() - x`, `/ 60000`, `* 24 * 60 * 60 * 1000`

This applies to human developers and to any AI agent working in this repo.

## What's already there

The file itself is the source of truth — every export has a comment saying when
to reach for it. This is the quick index:

**Parsing** — `toDate`

**Display** — `formatDate`, `formatDateTime`, `formatTime`, `formatDayMonth`,
`formatDayMonthTime`, `formatDayMonthTime12` ("Dec 7, 9:45 AM"), `formatMonthYear`, `formatLongDate`, `formatDayMonthYear`
("04 Dec 2026"), `formatDayMonthYearTime` ("04 Dec 2026, 9:00 AM"), `formatDayMonthYear24h` ("4 Dec 2026, 14:05", the design app's "Date Created" stamp), `formatDateTime12` ("Aug 15, 2026, 1:00 AM", licence expiry), `formatWithPattern`

**Machine / form values** — `toDateParam`, `toDateTimeInputValue`

**Relative** — `formatRelative`, `formatRelativeStrict`, `formatCompactRelative`,
`formatDistance`

**Durations** — `formatClockDuration`, `formatHumanDuration`

**Comparison and deadlines** — `daysUntil`, `daysBetween`, `minutesBetween`,
`secondsBetween`, `isPast`, `isBefore`, `isAfter`, `isWithinRange`, `subscriptionPeriodState`
(active / due for renewal / expired, for the Billing subscription card)

**Now and demo stamps** — `nowIso`, `daysAgoAt`, `hoursAgo`

**Arithmetic and boundaries** — `addDays`, `subDays`, `subMinutes`, `addMonths`, `subMonths`,
`startOfDay`, `endOfDay`, `startOfWeek`, `startOfMonth`, `endOfMonth`, `startOfYear`,
`endOfYear`, `atHour`

**Reporting** — `getDateRange`; `REPORT_PERIOD_OPTIONS`, `ReportPeriod`, `getReportPeriodRange`,
`isInReportPeriod` (the partner/installer portals' "Overall / Today / This Week…" select),
`reportPeriodBounds` (the same period as `{ from, to }` ISO query params; `to` is exclusive)

**Timezones** — `TIMEZONES`, `DEFAULT_TIMEZONE`, `getTimezoneLabel`,
`formatDateInTimezone`, `formatPatternInTimezone` (a date-fns pattern at a zone's wall-clock
time; the admin app's `usePreferences().formatDate/formatDateTime` use it with the platform's
Display Defaults), `formatTimeInTimezone`, `formatDateOnlyInTimezone`,
`formatTime12InTimezone` ("9:30 AM"), `browserTimeZone` (the viewer's IANA zone, for an export's `timezone` param), `formatScheduleInTimezone`
("02 Oct 2026 · 9:30 AM"), `formatDayMonthYearTimeInTimezone` ("02 Oct 2026, 9:30 AM", the
fleetflow table format), `getCurrentTimeInTimezone`. The `format*InTimezone` helpers take a
`Timezone` key or a raw IANA name (a user's saved preference, e.g. the
installer portal's Display Preferences) — never hardcode `Africa/Lagos` when a
preference exists.

**Types and constants** — `DateInput`, `Timezone`, `DateRangePreset`,
`EMPTY_DATE_LABEL`. Use these rather than redeclaring them.

Shared behaviour, so you never have to check:

- Every function takes `string | Date | null | undefined` and **never throws**.
- Missing or unparseable input returns the `fallback` (default `"—"`) or `null` —
  never `"Invalid Date"`. Pass your own where a column wants one:
  `formatRelative(user.lastActiveAt, "Never")`.

## Adding a function

1. Write it in `time-utils.ts`, with a comment saying **when to reach for it**.
2. Take `DateInput`, go through `toDate`, and accept a `fallback` if it returns a
   display string.
3. Add its name to the index above.
4. If the logic can be got wrong (branches, rounding, boundaries), add a case to
   `packages/app-core/src/utils/time-utils.test.ts` and run
   `pnpm --filter @truckmoov/app-core test`.

Reaching for `date-fns` inside `time-utils.ts` is correct and expected — it is
the one file allowed to import it.

## Setup

`@truckmoov/app-core` depends on `date-fns`, so run `pnpm install` after pulling
this if `time-utils` fails to resolve — pnpm links dependencies per package.
