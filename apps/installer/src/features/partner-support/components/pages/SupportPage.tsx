import {
  LifeBuoy, Wrench,
} from "lucide-react";
import { useState } from "react";
import {
  Tabs, TabsContent, TabsList, TabsTrigger,
} from "@/components/shadcn/tabs";
import { MyTickets } from "@/features/partner-support/components/ui/MyTickets";
import { ReportIssue } from "@/features/partner-support/components/ui/ReportIssue";
import { PageTitle } from "@/shared/components/layout/PageTitle";

/** Support: Report an Issue (category walkthrough) and My Tickets. */
export default function SupportPage() {
  const [
    tab,
    setTab,
  ] = useState("report");
  return (
    <>
      <PageTitle
        title="Support"
        description="Get help with your device models, stock, installers and partner account."
      />
      <Tabs
        value={tab}
        onValueChange={setTab}
        className="space-y-6"
      >
        <TabsList className="rounded-xl">
          <TabsTrigger
            value="report"
            className="gap-2 rounded-lg px-3.5"
          >
            <LifeBuoy className="h-4 w-4" />
            {" "}
            Report an Issue
          </TabsTrigger>
          <TabsTrigger
            value="tickets"
            className="gap-2 rounded-lg px-3.5"
          >
            <Wrench className="h-4 w-4" />
            {" "}
            My Tickets
          </TabsTrigger>
        </TabsList>
        <TabsContent
          value="report"
          className="space-y-6"
        >
          <ReportIssue onSubmitted={() => setTab("tickets")} />
        </TabsContent>
        <TabsContent
          value="tickets"
          className="space-y-4"
        >
          <MyTickets />
        </TabsContent>
      </Tabs>
    </>
  );
}
