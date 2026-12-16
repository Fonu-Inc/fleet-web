import {
  Building2,
  Download,
  Search,
  Users,
} from "lucide-react";
import {
  useMemo, useState,
} from "react";
import { Button } from "@/components/shadcn/button";
import {
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/shadcn/card";
import { Input } from "@/components/shadcn/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/shadcn/table";
import { exportToCSV } from "@/lib/exportTable";
import { useSupportTenantDirectory } from "./useSupportTenantDirectory";

type TicketsByTenantCardProps = {
  /** Unresolved tickets per tenant, from the support dashboard. */
  topTenants: Array<{
    tenantId: string; count: number;
  }>;
};

type TenantRow = {
  id: string;
  name: string;
  type: string;
  unresolved: number;
};

export function TicketsByTenantCard({ topTenants }: TicketsByTenantCardProps) {
  const {
    tenantName, tenantType,
  } = useSupportTenantDirectory();
  const [
    search,
    setSearch,
  ] = useState("");

  const rows = useMemo<TenantRow[]>(
    () => topTenants
      .map(({
        tenantId, count,
      }) => ({
        id: tenantId,
        name: tenantName(tenantId) ?? `${tenantId.slice(
          0,
          8,
        )}…`,
        type: tenantType(tenantId),
        unresolved: count,
      }))
      // ponytail: busiest-first should sort by tickets lodged; the dashboard only returns unresolved counts.
      .sort((a, b) => b.unresolved - a.unresolved),
    [
      topTenants,
      tenantName,
      tenantType,
    ],
  );

  const visible = useMemo(
    () => {
      const q = search.trim().toLowerCase();
      if (!q)
        return rows;
      return rows.filter(r => r.name.toLowerCase().includes(q) || r.type.toLowerCase().includes(q));
    },
    [
      rows,
      search,
    ],
  );

  const handleExport = () => exportToCSV(
    visible,
    [
      {
        header: "Tenant Name", accessor: "name",
      },
      {
        header: "Tenant Type", accessor: "type",
      },
      {
        header: "Tickets Lodged", accessor: () => "-",
      },
      {
        header: "Resolved", accessor: () => "-",
      },
      {
        header: "Unresolved", accessor: "unresolved",
      },
    ],
    "tickets-by-tenant",
  );

  return (
    <div className="rounded-2xl surface-sleek text-card-foreground lg:col-span-2">
      <CardHeader className="p-6 pb-4 flex flex-row items-start justify-between gap-3 space-y-0">
        <div>
          <CardTitle className="font-display flex items-center gap-2">
            <Users className="h-5 w-5" />
            Tickets by Tenant
          </CardTitle>
          <CardDescription>Tickets each tenant has lodged, and how many are resolved or still unresolved.</CardDescription>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="h-8 rounded-lg px-3 text-xs bg-transparent border-input"
          onClick={handleExport}
          disabled={visible.length === 0}
        >
          <Download className="h-4 w-4 mr-2" />
          Export Data
        </Button>
      </CardHeader>
      <CardContent className="p-6 pt-0 space-y-4">
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="rounded-xl pl-9"
            placeholder="Search by tenant name or type..."
            aria-label="Search tenants"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <div
          className="overflow-x-auto rounded-xl border border-border/60"
          data-testid="tickets-by-tenant"
        >
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tenant Name</TableHead>
                <TableHead>Tenant Type</TableHead>
                <TableHead>Tickets Lodged</TableHead>
                <TableHead>Resolved</TableHead>
                <TableHead>Unresolved</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map(row => (
                <TableRow key={row.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <Building2 className="h-5 w-5" />
                      </div>
                      <span className="font-medium">{row.name}</span>
                    </div>
                  </TableCell>
                  <TableCell>{row.type}</TableCell>
                  {/* ponytail: lodged and resolved need a per-tenant aggregate; the dashboard returns unresolved counts only. */}
                  <TableCell className="font-medium tabular-nums">-</TableCell>
                  <TableCell className="tabular-nums">-</TableCell>
                  <TableCell className="tabular-nums">{row.unresolved}</TableCell>
                </TableRow>
              ))}
              {visible.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="py-8 text-center text-sm text-muted-foreground"
                  >
                    {rows.length === 0 ? "No tickets yet" : "No tenants match your search"}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </div>
  );
}
