import type {
  SupportCategory, TicketPriority,
} from "@/features/partner-support/utils/support";
import {
  ArrowLeft, Lightbulb,
} from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/shadcn/button";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/shadcn/select";
import { Textarea } from "@/components/shadcn/textarea";
import { RelatedInstallationSelect } from "@/features/partner-support/components/ui/RelatedInstallationSelect";
import { TicketFilesInput } from "@/features/partner-support/components/ui/TicketFilesInput";
import { useRaiseTicket } from "@/features/partner-support/hooks/useRaiseTicket";
import {
  DETAILS_PLACEHOLDER, SUPPORT_CATEGORIES, SUPPORT_TIPS, URGENCY_OPTIONS,
} from "@/features/partner-support/utils/support";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/shared/components/ui/Card";
import { ToneBadge } from "@/shared/components/ui/ToneBadge";
import { usePartnerProfileStore } from "@/shared/stores/partnerProfileStore";

/** Support → Report an Issue: pick a category, then describe the problem. */
export function ReportIssue({ onSubmitted }: { onSubmitted: () => void }) {
  const callbackNumber = usePartnerProfileStore(st => st.profile.phone);
  const {
    raise, pending,
  } = useRaiseTicket();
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
  ] = useState<string | undefined>();
  const [
    urgency,
    setUrgency,
  ] = useState<TicketPriority>("medium");
  const [
    details,
    setDetails,
  ] = useState("");
  const [
    files,
    setFiles,
  ] = useState<File[]>([]);

  const reset = () => {
    setCategory(null);
    setIssue("");
    setSubject("");
    setJobId(undefined);
    setUrgency("medium");
    setDetails("");
    setFiles([]);
  };

  const ready = subject.trim().length >= 3 && !!details.trim();

  const submit = async () => {
    if (!category || !ready)
      return;
    const ok = await raise(
      {
        title: subject.trim(),
        description: details.trim(),
        category: category.id,
        priority: urgency,
        issueType: issue || undefined,
        installationId: jobId,
      },
      files,
    );
    if (!ok)
      return;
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
                      maxLength={120}
                      onChange={e => setSubject(e.target.value)}
                      placeholder="Briefly describe what you need help with"
                    />
                  </div>
                  <RelatedInstallationSelect
                    value={jobId}
                    onChange={setJobId}
                  />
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
                <TicketFilesInput
                  id="report-files"
                  files={files}
                  onChange={setFiles}
                />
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
                    disabled={!ready || pending}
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
