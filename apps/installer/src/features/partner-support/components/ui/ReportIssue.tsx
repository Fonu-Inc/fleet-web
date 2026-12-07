import type {
  SupportCategory, TicketAttachment, TicketPriority,
} from "@/features/partner-support/utils/support";
import {
  ArrowLeft, Lightbulb,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/shadcn/select";
import { Textarea } from "@/components/shadcn/textarea";
import { useTicketStore } from "@/features/partner-support/stores/ticketStore";
import {
  DETAILS_PLACEHOLDER, filesToAttachments, SUPPORT_CATEGORIES, SUPPORT_TIPS, URGENCY_OPTIONS,
} from "@/features/partner-support/utils/support";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/shared/components/ui/Card";
import { ToneBadge } from "@/shared/components/ui/ToneBadge";
import { usePartnerProfileStore } from "@/shared/stores/partnerProfileStore";
import { usePartnerStore } from "@/shared/stores/partnerStore";

/** Support → Report an Issue: pick a category, then describe the problem. */
export function ReportIssue({ onSubmitted }: { onSubmitted: () => void }) {
  const callbackNumber = usePartnerProfileStore(st => st.profile.phone);
  const jobs = usePartnerStore(s => s.installations).filter(j => j.status !== "Done");
  const createTicket = useTicketStore(s => s.createTicket);
  const [
    category,
    setCategory,
  ] = useState<SupportCategory | null>(null);
  const [
    issue,
    setIssue,
  ] = useState("");
  const [
    subject,
    setSubject,
  ] = useState("");
  const [
    jobId,
    setJobId,
  ] = useState("none");
  const [
    urgency,
    setUrgency,
  ] = useState<TicketPriority>("medium");
  const [
    details,
    setDetails,
  ] = useState("");
  const [
    attachments,
    setAttachments,
  ] = useState<TicketAttachment[]>([]);

  const reset = () => {
    setCategory(null);
    setIssue("");
    setSubject("");
    setJobId("none");
    setUrgency("medium");
    setDetails("");
    setAttachments([]);
  };

  const submit = () => {
    if (!category || !subject.trim() || !details.trim())
      return;
    createTicket({
      subject: subject.trim(),
      description: details.trim(),
      category: category.ticketCategory,
      priority: urgency,
      installationId: jobId === "none" ? undefined : jobId,
      partnerCategory: category.label,
      issueType: issue,
      attachments,
    });
    toast.success("Ticket submitted to partner support.");
    reset();
    onSubmitted();
  };

  return (
    <>
      <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 text-sm">
        <p className="font-semibold">Device Partner Support</p>
        <p className="mt-1 text-muted-foreground">Include the affected model, stock reference or installation job so the partner team has the right context.</p>
      </div>
      {category
        ? (
            <Card>
              <CardHeader className="space-y-3">
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-fit gap-2"
                  onClick={reset}
                >
                  <ArrowLeft className="h-4 w-4" />
                  {" "}
                  Back to categories
                </Button>
                <CardTitle className="flex items-center gap-2 text-base">
                  <category.icon className="h-4 w-4 text-primary" />
                  {" "}
                  {category.label}
                </CardTitle>
                <CardDescription>{category.description}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="space-y-2">
                  <Label>What is happening?</Label>
                  <div className="flex flex-wrap gap-2">
                    {category.issues.map(i => (
                      <ToneBadge
                        key={i}
                        tone={false}
                        variant={issue === i ? "default" : "outline"}
                        className="cursor-pointer px-3 py-1.5"
                        onClick={() => setIssue(i)}
                      >
                        {i}
                      </ToneBadge>
                    ))}
                  </div>
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor="report-subject">Title / Subject</Label>
                    <Input
                      id="report-subject"
                      value={subject}
                      onChange={e => setSubject(e.target.value)}
                      placeholder="Briefly describe what you need help with"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Related installation (optional)</Label>
                    <Select
                      value={jobId}
                      onValueChange={setJobId}
                    >
                      <SelectTrigger><SelectValue placeholder="Select a job" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Not related to a job</SelectItem>
                        {jobs.map(j => (
                          <SelectItem
                            key={j.id}
                            value={j.id}
                          >
                            {`${j.id} · ${j.customer}`}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Urgency</Label>
                    <Select
                      value={urgency}
                      onValueChange={v => setUrgency(v as TicketPriority)}
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {URGENCY_OPTIONS.map(o => (
                          <SelectItem
                            key={o.value}
                            value={o.value}
                          >
                            {o.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="report-details">Issue details</Label>
                  <Textarea
                    id="report-details"
                    rows={5}
                    placeholder={DETAILS_PLACEHOLDER}
                    value={details}
                    onChange={e => setDetails(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="report-files">Attachments</Label>
                  <Input
                    id="report-files"
                    type="file"
                    multiple
                    accept="image/*,.pdf,.doc,.docx,.txt"
                    onChange={e => setAttachments(filesToAttachments(e.target.files))}
                  />
                  {attachments.length > 0 && (
                    <div className="space-y-1">
                      {attachments.map(a => (
                        <p
                          key={a.name}
                          className="rounded-lg border px-3 py-2 text-xs"
                        >
                          {`${a.name} · ${Math.ceil(a.size / 1024)} KB`}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="report-callback">Your callback number</Label>
                  <Input
                    id="report-callback"
                    value={callbackNumber}
                    readOnly
                    className="bg-muted/40"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <Button
                    variant="outline"
                    onClick={reset}
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={submit}
                    disabled={!subject.trim() || !details.trim()}
                  >
                    Submit to partner support
                  </Button>
                </div>
              </CardContent>
            </Card>
          )
        : (
            <>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {SUPPORT_CATEGORIES.map(c => (
                  <Card
                    key={c.id}
                    className="cursor-pointer transition-colors hover:border-primary/50"
                    onClick={() => setCategory(c)}
                  >
                    <CardHeader className="space-y-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                        <c.icon className="h-5 w-5 text-primary" />
                      </div>
                      <CardTitle className="text-base">{c.label}</CardTitle>
                      <CardDescription>{c.description}</CardDescription>
                    </CardHeader>
                  </Card>
                ))}
              </div>
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Lightbulb className="h-4 w-4 text-primary" />
                    {" "}
                    Before you raise a ticket
                  </CardTitle>
                  {/* The design's CardTitle adds this description to every card without one. */}
                  <CardDescription>Reported issues, support requests, and resolution progress.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2 text-sm text-muted-foreground">
                  {SUPPORT_TIPS.map(t => <p key={t}>{`• ${t}`}</p>)}
                </CardContent>
              </Card>
            </>
          )}
    </>
  );
}
