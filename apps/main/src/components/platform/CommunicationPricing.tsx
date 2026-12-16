import { formatDate } from "@truckmoov/app-core/utils/time-utils";
import {
  DollarSign, MessageCircle, MessageSquare, Phone, RefreshCw, Save,
} from "lucide-react";
import {
  useEffect, useState,
} from "react";
import { toast } from "sonner";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/components/shadcn/card";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import { Separator } from "@/components/shadcn/separator";
import { Switch } from "@/components/shadcn/switch";

type CommunicationRate = {
  id: string;
  communication_type: string;
  rate_ngn: number;
  rate_unit: string;
  description: string | null;
  is_active: boolean;
  updated_at: string;
};

export function CommunicationPricing() {
  const [
    rates,
    setRates,
  ] = useState<CommunicationRate[]>([]);
  const [
    loading,
    setLoading,
  ] = useState(true);
  const [saving] = useState(false);
  const [
    editedRates,
    setEditedRates,
  ] = useState<Record<string, number>>({});

  const fetchRates = async () => {
    setLoading(true);
    setRates([]);
    setEditedRates({});
    setLoading(false);
  };

  useEffect(
    () => {
      fetchRates();
    },
    [],
  );

  const handleRateChange = (id: string, value: string) => {
    const numValue = Number.parseFloat(value) || 0;
    setEditedRates(prev => ({
      ...prev, [id]: numValue,
    }));
  };

  const handleToggleActive = async (_id: string, _isActive: boolean) => {
    toast.info("Coming soon");
  };

  const handleSaveRates = async () => {
    toast.info("Coming soon");
  };

  const getIcon = (type: string) => {
    switch (type) {
      case "call":
        return <Phone className="h-5 w-5" />;
      case "sms":
        return <MessageSquare className="h-5 w-5" />;
      case "whatsapp":
        return <MessageCircle className="h-5 w-5" />;
      default:
        return <DollarSign className="h-5 w-5" />;
    }
  };

  const getTypeBadgeColor = (type: string) => {
    switch (type) {
      case "call":
        return "bg-info/10 text-info border-info/20";
      case "sms":
        return "bg-success/10 text-success border-success/20";
      case "whatsapp":
        return "bg-success/10 text-success border-success/20";
      default:
        return "";
    }
  };

  const hasChanges = rates.some(rate => editedRates[rate.id] !== rate.rate_ngn);

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8">
          <RefreshCw className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <DollarSign className="h-5 w-5 text-primary" />
              Communication Pricing
            </CardTitle>
            <CardDescription>
              Configure usage-based billing rates for all communication channels
            </CardDescription>
          </div>
          <Button
            onClick={handleSaveRates}
            disabled={saving || !hasChanges}
          >
            {saving
              ? (
                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                )
              : (
                  <Save className="h-4 w-4 mr-2" />
                )}
            Save Changes
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {rates.map(rate => (
            <Card
              key={rate.id}
              className={`border-2 ${rate.is_active ? "border-primary/20" : "border-muted opacity-60"}`}
            >
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className={`p-2 rounded-lg ${getTypeBadgeColor(rate.communication_type)}`}>
                      {getIcon(rate.communication_type)}
                    </div>
                    <div>
                      <h4 className="font-semibold capitalize">{rate.communication_type}</h4>
                      <p className="text-xs text-muted-foreground">
                        {rate.rate_unit === "per_minute" ? "Per Minute" : "Per Message"}
                      </p>
                    </div>
                  </div>
                  <Switch
                    checked={rate.is_active}
                    onCheckedChange={checked => handleToggleActive(
                      rate.id,
                      checked,
                    )}
                  />
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor={`rate-${rate.id}`}>Rate (₦)</Label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">₦</span>
                    <Input
                      id={`rate-${rate.id}`}
                      type="number"
                      min="0"
                      step="0.01"
                      value={editedRates[rate.id] || 0}
                      onChange={e => handleRateChange(
                        rate.id,
                        e.target.value,
                      )}
                      className="pl-8"
                      disabled={!rate.is_active}
                    />
                  </div>
                </div>

                {rate.description && (
                  <p className="text-sm text-muted-foreground">{rate.description}</p>
                )}

                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Last updated</span>
                  <span>{formatDate(rate.updated_at)}</span>
                </div>

                {editedRates[rate.id] !== rate.rate_ngn && (
                  <Badge
                    variant="outline"
                    className="w-full justify-center bg-warning/10 text-warning border-warning/20"
                  >
                    Unsaved changes
                  </Badge>
                )}
              </CardContent>
            </Card>
          ))}
        </div>

        <Separator />

        <div className="bg-muted/50 rounded-lg p-4">
          <h4 className="font-medium mb-2">Billing Summary</h4>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 text-sm">
            {rates.filter(r => r.is_active).map(rate => (
              <div
                key={rate.id}
                className="flex items-center justify-between"
              >
                <span className="capitalize text-muted-foreground">
                  {rate.communication_type}
                  :
                </span>
                <span className="font-medium">
                  ₦
                  {editedRates[rate.id]?.toLocaleString() || rate.rate_ngn.toLocaleString()}
                  <span className="text-muted-foreground ml-1">
                    /
                    {rate.rate_unit === "per_minute" ? "min" : "msg"}
                  </span>
                </span>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
