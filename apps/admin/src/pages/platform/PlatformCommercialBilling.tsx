import {
  CreditCard, FileText, ListChecks, Package, ReceiptText,
} from "lucide-react";
import { useState } from "react";
import { FeatureCatalogueTab } from "@/components/platform/billing/FeatureCatalogueTab";
import { InvoicesTab } from "@/components/platform/billing/InvoicesTab";
import { PaymentsTab } from "@/components/platform/billing/PaymentsTab";
import { QuotationsTab } from "@/components/platform/billing/QuotationsTab";
import { SubscriptionPlansTab } from "@/components/platform/billing/SubscriptionPlansTab";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/shadcn/tabs";
import { PageTitle } from "@/shared/components/layout/PageTitle";

const TABS = [
  {
    value: "items", label: "Chargeable Items", icon: Package,
  },
  {
    value: "features", label: "Feature Catalogue", icon: ListChecks,
  },
  {
    value: "quotations", label: "Quotation History", icon: FileText,
  },
  {
    value: "invoices", label: "Invoices", icon: ReceiptText,
  },
  {
    value: "payments", label: "Payments History", icon: CreditCard,
  },
];

// Tab labels, headings and descriptions are copied verbatim from the design app.
const TAB_HEADINGS: Record<string, {
  title: string; description: string;
}> = {
  items: {
    title: "Chargeable Items", description: "View and manage the products, services, and other items that contribute to customer charges.",
  },
  features: {
    title: "Feature Catalogue", description: "Create and manage the features that subscription plans can include.",
  },
  quotations: {
    title: "Quotation History", description: "View and track quotations generated for customers, including their amounts, statuses, and associated details.",
  },
  invoices: {
    title: "Invoices", description: "View customer invoices and whether each has been paid in full.",
  },
  payments: {
    title: "Payment History", description: "View and track customer payment transactions, including payment dates, amounts, methods, and statuses.",
  },
};

/** `/subscription` — `manualTitle` in sidebarNav: the heading follows the active tab, under the bar. */
export default function PlatformCommercialBilling() {
  const [
    tab,
    setTab,
  ] = useState("items");

  return (
    <div className="space-y-6">
      <Tabs
        value={tab}
        onValueChange={setTab}
        className="space-y-4"
      >
        <div className="overflow-x-auto">
          <TabsList className="h-10 flex w-max mx-auto rounded-xl">
            {TABS.map(t => (
              <TabsTrigger
                key={t.value}
                value={t.value}
                className="px-3.5 rounded-lg gap-1.5"
              >
                <t.icon className="h-3.5 w-3.5" />
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        <PageTitle {...TAB_HEADINGS[tab]} />

        <TabsContent value="items">
          <SubscriptionPlansTab />
        </TabsContent>
        <TabsContent value="features">
          <FeatureCatalogueTab />
        </TabsContent>
        <TabsContent value="quotations">
          <QuotationsTab />
        </TabsContent>
        <TabsContent value="invoices">
          <InvoicesTab />
        </TabsContent>
        <TabsContent value="payments">
          <PaymentsTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
