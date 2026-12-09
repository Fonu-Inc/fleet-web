import { useNavigate } from "react-router";
import { ReportIssue } from "@/components/support/ReportIssue";

export default function ReportIssuePage() {
  const navigate = useNavigate();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Report an Issue</h2>
        <p className="text-sm text-muted-foreground">
          Tell our support team what's wrong, with the details they need to help.
        </p>
      </div>
      <ReportIssue onSuccess={() => navigate("/help")} />
    </div>
  );
}
