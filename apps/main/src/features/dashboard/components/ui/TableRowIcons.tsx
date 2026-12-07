import type { LucideIcon } from "lucide-react";
import {
  Activity,
  Building2,
  Cpu,
  CreditCard,
  FileText,
  HardHat,
  MapPin,
  Package,
  ShieldAlert,
  Smartphone,
  Truck,
  Users,
  Wrench,
} from "lucide-react";
import {
  useEffect, useState,
} from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router";

/**
 * Which icon a table's rows get, first match wins, tried against the table's title, then
 * its header text, then the path (the design app's `Vbt`).
 */
const ICON_RULES: [RegExp, LucideIcon][] = [
  [
    /violation|incident|alert|security/i,
    ShieldAlert,
  ],
  [
    /trip|journey|vehicle|fleet|fuel/i,
    Truck,
  ],
  [
    /installer|installation/i,
    HardHat,
  ],
  [
    /device|hardware|imei|manufacturer|model/i,
    Cpu,
  ],
  [
    /sim|bundle|connectivity/i,
    Smartphone,
  ],
  [
    /maintenance|service record/i,
    Wrench,
  ],
  [
    /invoice|payment|billing|wallet|transaction|quotation|subscription/i,
    CreditCard,
  ],
  [
    /driver|user|team|member|contact/i,
    Users,
  ],
  [
    /tenant|customer|partner|organization|company/i,
    Building2,
  ],
  [
    /geofence|geozone|location/i,
    MapPin,
  ],
  [
    /stock|inventory|order|job/i,
    Package,
  ],
  [
    /document|licence|license|report|ticket|request|application/i,
    FileText,
  ],
  [
    /audit|activity|event|log/i,
    Activity,
  ],
];

/** A cell that already shows a picture or icon keeps it instead of getting a tile. */
const HAS_VISUAL = "img, [data-slot=avatar], [data-row-visual], .h-10.w-10:not([data-row-icon]), .rounded-full:not([data-row-icon]), svg:not([data-row-icon] svg)";

const TILE_CLASS = "pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary";

function iconFor(table: HTMLTableElement, pathname: string): LucideIcon {
  let title = table.caption?.textContent || "";
  for (let el = table.parentElement; el && el.tagName !== "MAIN" && el.tagName !== "BODY" && !title; el = el.parentElement)
    title = el.querySelector("h3, [data-table-title]")?.textContent || "";
  const headers = Array.from(table.querySelectorAll("thead th")).map(th => th.textContent || "").join(" ");
  for (const text of [
    title,
    headers,
    pathname,
  ]) {
    const rule = ICON_RULES.find(([pattern]) => pattern.test(text));
    if (rule)
      return rule[1];
  }
  return FileText;
}

type Tile = {
  host: HTMLSpanElement;
  Icon: LucideIcon;
};

/**
 * The design app's table row icons (`Gbt`, mounted in its dashboard layout): the first
 * non-empty cell of every row in a page or dialog table gets a tinted icon tile, picked by
 * the table's subject. The cell is padded for it by `td.table-row-icon-cell` in
 * `shared/global.css`. Rows with a merged cell (loading, empty, error rows) and total rows
 * are left alone, and so are cells that already carry a picture or icon.
 */
export function TableRowIcons() {
  const { pathname } = useLocation();
  const [
    tiles,
    setTiles,
  ] = useState<Tile[]>([]);

  useEffect(
    () => {
      const byCell = new Map<HTMLTableCellElement, Tile>();
      let frame = 0;

      const scan = () => {
        frame = 0;
        const live = new Set<HTMLTableCellElement>();
        document.querySelectorAll<HTMLTableElement>("main table, [role=dialog] table").forEach((table) => {
          const Icon = iconFor(
            table,
            pathname,
          );
          table.querySelectorAll<HTMLTableRowElement>("tbody > tr").forEach((row) => {
            const cells = Array.from(row.cells);
            if (cells.length < 2 || cells.some(c => c.colSpan > 1))
              return;
            const cell = cells.find(c => c.textContent?.trim() && !c.querySelector("[role=checkbox], input[type=checkbox]"));
            if (!cell || /^(?:total|subtotal|grand total)\b/i.test(cell.textContent?.trim() || "") || cell.querySelector(HAS_VISUAL))
              return;
            live.add(cell);
            const existing = byCell.get(cell);
            if (existing?.host.isConnected) {
              existing.Icon = Icon;
              return;
            }
            const host = document.createElement("span");
            host.dataset.rowIcon = "";
            host.className = TILE_CLASS;
            host.setAttribute(
              "aria-hidden",
              "true",
            );
            cell.classList.add("table-row-icon-cell");
            cell.prepend(host);
            byCell.set(
              cell,
              {
                host,
                Icon,
              },
            );
          });
        });
        byCell.forEach(({ host }, cell) => {
          if (!live.has(cell)) {
            host.remove();
            cell.classList.remove("table-row-icon-cell");
            byCell.delete(cell);
          }
        });
        setTiles((prev) => {
          const next = [...byCell.values()].map(t => ({ ...t }));
          return prev.length === next.length && prev.every((t, i) => t.host === next[i].host && t.Icon === next[i].Icon) ? prev : next;
        });
      };

      // Tables render and re-render on their own schedule; rescan once per frame of changes.
      const observer = new MutationObserver(() => {
        if (!frame)
          frame = requestAnimationFrame(scan);
      });
      observer.observe(
        document.body,
        {
          childList: true,
          subtree: true,
          characterData: true,
        },
      );
      frame = requestAnimationFrame(scan);
      return () => {
        observer.disconnect();
        cancelAnimationFrame(frame);
        byCell.forEach(({ host }, cell) => {
          host.remove();
          cell.classList.remove("table-row-icon-cell");
        });
      };
    },
    [pathname],
  );

  return (
    <>
      {tiles.map(({
        host, Icon,
      }, i) => createPortal(
        <Icon className="h-5 w-5" />,
        host,

        String(i),
      ))}
    </>
  );
}
