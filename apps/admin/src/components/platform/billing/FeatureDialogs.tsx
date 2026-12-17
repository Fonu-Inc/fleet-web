import type { PlanFeature } from "@truckmoov/api/billing";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  useCreatePlanFeature,
  useUpdatePlanFeature,
} from "@truckmoov/api/billing";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";
import {
  ACTIVE_STATUS,
  NO_ENDPOINT,
} from "@/components/platform/billing/billingFormat";
import {
  PlanChip,
  StatusBadge,
} from "@/components/platform/billing/billingUi";
import { Button } from "@/components/shadcn/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/shadcn/form";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn/select";
import { Textarea } from "@/components/shadcn/textarea";

export const FEATURE_FORM_ID = "plan-feature-form";

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

function FeatureForm({
  feature, usedBy, catalogue, onClose,
}: {
  feature: PlanFeature | null; usedBy: string[]; catalogue: PlanFeature[]; onClose: () => void;
}) {
  const create = useCreatePlanFeature();
  const update = useUpdatePlanFeature();
  const nameLocked = !!feature && usedBy.length > 0;
  const schema = z.object({
    name: z.string().trim().min(
      1,
      "Give the feature a name.",
    ).refine(
      name => !catalogue.some(f => f.id !== feature?.id && sameName(
        f.name,
        name,
      )),
      "A feature with this name is already in the catalogue.",
    ),
  });
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { name: feature?.name ?? "" },
  });

  const save = async ({ name }: z.infer<typeof schema>) => {
    const trimmed = name.trim();
    try {
      if (!feature) {
        await create.mutateAsync({
          data: {
            name: trimmed, status: "current",
          },
        });
      }
      else if (trimmed !== feature.name) {
        await update.mutateAsync({
          id: feature.id, data: { name: trimmed },
        });
      }
      toast.success(feature ? `${trimmed} updated` : `${trimmed} added to the feature catalogue`);
      onClose();
    }
    catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't save the feature");
    }
  };

  return (
    <Form {...form}>
      <form
        id={FEATURE_FORM_ID}
        className="space-y-4"
        onSubmit={form.handleSubmit(save)}
      >
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem className="space-y-1.5">
              <FormLabel required>Feature name</FormLabel>
              <FormControl>
                <Input
                  {...field}
                  disabled={nameLocked}
                  placeholder="e.g. Real-time vehicle tracking"
                  className="rounded-xl"
                />
              </FormControl>
              {nameLocked && <p className="text-xs text-muted-foreground">{`The name cannot change while the feature is on ${usedBy.join(", ")}.`}</p>}
              <FormMessage className="text-xs font-medium" />
            </FormItem>
          )}
        />
        {/* ponytail: PlanFeature has no description or category, and its status is current / upcoming rather than active / inactive. */}
        <div className="space-y-1.5">
          <Label htmlFor="feature-description">Description</Label>
          <Textarea
            id="feature-description"
            rows={3}
            disabled
            placeholder="What the customer gets with this feature"
            className="resize-y rounded-xl"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="feature-category">Category</Label>
          <Select disabled>
            <SelectTrigger
              id="feature-category"
              className="rounded-xl"
            >
              <SelectValue placeholder="Choose a category" />
            </SelectTrigger>
            <SelectContent />
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="feature-status">Status</Label>
          <Select
            value="active"
            disabled
          >
            <SelectTrigger
              id="feature-status"
              className="rounded-xl"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">Inactive features are not offered when adding features to a plan.</p>
        </div>
        <DialogFooter className="gap-2">
          <Button
            type="button"
            variant="outline"
            className="rounded-xl"
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            className="rounded-xl"
            loading={create.isPending || update.isPending}
          >
            {feature ? "Save changes" : "Add feature"}
          </Button>
        </DialogFooter>
      </form>
    </Form>
  );
}

/** Add Feature / Edit Feature. */
export function FeatureFormDialog({
  open, feature, usedBy, catalogue, onClose,
}: {
  open: boolean; feature: PlanFeature | null; usedBy: string[]; catalogue: PlanFeature[]; onClose: () => void;
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={o => !o && onClose()}
    >
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto rounded-2xl">
        <DialogHeader>
          <DialogTitle>{feature ? "Edit Feature" : "Add Feature"}</DialogTitle>
          <DialogDescription>
            {feature ? "Update how this feature appears in the catalogue." : "Active features can be ticked onto any subscription plan."}
          </DialogDescription>
        </DialogHeader>
        {open && (
          <FeatureForm
            key={feature?.id ?? "new"}
            feature={feature}
            usedBy={usedBy}
            catalogue={catalogue}
            onClose={onClose}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function Fact({
  label, value,
}: {
  label: string; value: string;
}) {
  return (
    <div className="rounded-xl border border-border/60 p-4">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1.5 text-sm font-semibold">{value}</p>
    </div>
  );
}

/** View: category, date created and the plans that list the feature. */
export function FeatureDetailsDialog({
  feature, plans, onClose,
}: {
  feature: PlanFeature | null; plans: string[]; onClose: () => void;
}) {
  return (
    <Dialog
      open={!!feature}
      onOpenChange={o => !o && onClose()}
    >
      <DialogContent className="max-h-[88vh] max-w-lg overflow-y-auto rounded-2xl">
        {feature && (
          <>
            <DialogHeader>
              <div className="flex flex-wrap items-start justify-between gap-3 pr-6">
                <div className="min-w-0">
                  <DialogTitle className="text-xl">{feature.name}</DialogTitle>
                  {/* ponytail: PlanFeature has no description. */}
                  <DialogDescription>No description recorded.</DialogDescription>
                </div>
                <StatusBadge meta={ACTIVE_STATUS} />
              </div>
            </DialogHeader>
            {/* ponytail: PlanFeature has no category or createdAt. */}
            <div className="grid gap-3 sm:grid-cols-2">
              <Fact
                label="Category"
                value={NO_ENDPOINT}
              />
              <Fact
                label="Date created"
                value={NO_ENDPOINT}
              />
            </div>
            <section
              className="space-y-2"
              data-testid="feature-plans"
            >
              <h3 className="text-sm font-medium">{`Plans with this feature (${plans.length})`}</h3>
              {plans.length === 0
                ? <p className="text-sm text-muted-foreground">No subscription plan includes this feature yet.</p>
                : (
                    <ul className="flex flex-wrap gap-2">
                      {plans.map(name => (
                        <li key={name}><PlanChip name={name} /></li>
                      ))}
                    </ul>
                  )}
            </section>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
