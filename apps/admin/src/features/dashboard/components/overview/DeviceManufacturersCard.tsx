import type { SystemSnapshotPeriod } from "@truckmoov/api/auth";
import { useQuery } from "@tanstack/react-query";
import { getSystemDeviceManufacturersQueryOptions } from "@truckmoov/api/auth";
import {
  Calendar,
  Eye,
  Server,
} from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button } from "@/components/shadcn/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/shadcn/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn/select";
import { CHART_TOOLTIP_STYLE } from "./overviewFormat";
import { WidgetBody } from "./WidgetBody";

const RANGE_OPTIONS: {
  value: SystemSnapshotPeriod; label: string;
}[] = [
  {
    value: "all", label: "All Time",
  },
  {
    value: "7d", label: "Last 7 Days",
  },
  {
    value: "30d", label: "Last 30 Days",
  },
  {
    value: "90d", label: "Last 90 Days",
  },
];

/** Device Distribution by Manufacturer — fleetflow's vendor bar chart, from live device counts. */
export function DeviceManufacturersCard() {
  const navigate = useNavigate();
  const [
    deviceChartRange,
    setDeviceChartRange,
  ] = useState<SystemSnapshotPeriod>("all");
  const {
    data,
    isLoading,
    isError,
    refetch,
  } = useQuery(getSystemDeviceManufacturersQueryOptions(deviceChartRange));
  const deviceStats = data?.data.manufacturers ?? [];

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Server className="h-5 w-5 text-primary" />
              Device Distribution by Manufacturer
            </CardTitle>
            <CardDescription>
              {deviceChartRange === "all"
                ? "Every device on the platform, platform stock included, by hardware vendor"
                : "Devices added in the period, platform stock included, by hardware vendor"}
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Select
              value={deviceChartRange}
              onValueChange={v => setDeviceChartRange(v as SystemSnapshotPeriod)}
            >
              <SelectTrigger
                className="w-[150px] h-8"
                aria-label="Devices added in"
              >
                <Calendar className="h-3.5 w-3.5 mr-2 text-muted-foreground" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {RANGE_OPTIONS.map(o => (
                  <SelectItem
                    key={o.value}
                    value={o.value}
                  >
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate("/devices")}
            >
              <Eye className="h-4 w-4 mr-2" />
              Manage
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <WidgetBody
          isLoading={isLoading}
          isError={isError}
          onRetry={refetch}
          isEmpty={deviceStats.length === 0}
          emptyMessage="No devices in this period."
          skeletonClassName="h-[300px] w-full"
        >
          <ResponsiveContainer
            width="100%"
            height={300}
          >
            <BarChart
              data={deviceStats}
              layout="vertical"
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="hsl(var(--border))"
              />
              <XAxis
                type="number"
                stroke="hsl(var(--muted-foreground))"
                fontSize={12}
              />
              <YAxis
                dataKey="manufacturer"
                type="category"
                stroke="hsl(var(--muted-foreground))"
                fontSize={12}
                width={80}
              />
              <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
              <Bar
                dataKey="count"
                fill="hsl(var(--primary))"
                radius={[
                  0,
                  4,
                  4,
                  0,
                ]}
              />
            </BarChart>
          </ResponsiveContainer>
        </WidgetBody>
      </CardContent>
    </Card>
  );
}
