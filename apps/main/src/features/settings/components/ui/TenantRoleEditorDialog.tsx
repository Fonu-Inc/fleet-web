import type { CustomTenantRole } from "@truckmoov/api/auth/organization-roles";
import type { PermissionArea } from "@/features/settings/utils/roleAccess";
import {
  useCreateOrganizationRole, useUpdateOrganizationRole,
} from "@truckmoov/api/auth/organization-roles";
import {
  Search, ShieldCheck,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { Checkbox } from "@/components/shadcn/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import { Textarea } from "@/components/shadcn/textarea";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The custom role being edited; omit to create one. */
  role?: CustomTenantRole | null;
  /** The areas the signed-in admin may grant: only their own permissions. */
  areas: PermissionArea[];
};

/** Create or edit a custom role, choosing See and Change per area. */
export function TenantRoleEditorDialog({
  open, onOpenChange, role, areas,
}: Props) {
  const createRole = useCreateOrganizationRole();
  const updateRole = useUpdateOrganizationRole();
  const saving = createRole.isPending || updateRole.isPending;
  const [
    name,
    setName,
  ] = useState("");
  const [
    description,
    setDescription,
  ] = useState("");
  const [
    selected,
    setSelected,
  ] = useState<Set<string>>(() => new Set());
  const [
    query,
    setQuery,
  ] = useState("");

  const [
    shownFor,
    setShownFor,
  ] = useState<{
    open: boolean; role?: CustomTenantRole | null;
  }>({ open: false });
  if (shownFor.open !== open || shownFor.role !== role) {
    setShownFor({
      open, role,
    });
    if (open) {
      setName(role?.name ?? "");
      setDescription(role?.description ?? "");
      setSelected(new Set(role?.permissions ?? []));
      setQuery("");
    }
  }

  const q = query.trim().toLowerCase();
  const shown = q ? areas.filter(a => a.label.toLowerCase().includes(q)) : areas;

  const toggle = (key: string | null, on: boolean) => {
    if (!key)
      return;
    setSelected((prev) => {
      const next = new Set(prev);
      if (on)
        next.add(key);
      else next.delete(key);
      return next;
    });
  };

  const handleSave = () => {
    if (!name.trim()) {
      toast.error("Give the role a name");
      return;
    }
    if (selected.size === 0) {
      toast.error("Select at least one permission");
      return;
    }
    const body = {
      name: name.trim(),
      description: description.trim() || undefined,
      permissions: [...selected],
    };
    const done = {
      onSuccess: () => {
        toast.success(role ? `${body.name} updated` : `${body.name} created`);
        onOpenChange(false);
      },
      onError: (error: { message?: string }) => toast.error(error.message || "Could not save the role"),
    };
    if (role) {
      updateRole.mutate(
        {
          id: role.id, ...body,
        },
        done,
      );
    }
    else {
      createRole.mutate(
        body,
        done,
      );
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
    >
      <DialogContent className="max-w-3xl w-[95vw] h-[88dvh] max-h-[820px] flex flex-col overflow-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-primary" />
            {role ? `Edit ${role.name}` : "Create New Role"}
          </DialogTitle>
          <DialogDescription>Name the role and choose what it can see and change. You can only grant what you hold yourself.</DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label
              htmlFor="role-name"
              required
            >
              Role name
            </Label>
            <Input
              id="role-name"
              value={name}
              maxLength={80}
              placeholder="e.g. Night dispatcher"
              onChange={e => setName(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="role-desc">Description</Label>
            <Textarea
              id="role-desc"
              rows={2}
              maxLength={240}
              value={description}
              placeholder="Short summary of what this role is for"
              onChange={e => setDescription(e.target.value)}
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 pt-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              className="pl-10"
              placeholder="Search permissions..."
              value={query}
              onChange={e => setQuery(e.target.value)}
            />
          </div>
          <Badge
            variant="secondary"
            className="whitespace-nowrap"
          >
            {selected.size}
            {" "}
            selected
          </Badge>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain rounded-xl border border-border/50 divide-y divide-border/50">
          {shown.map(area => (
            <div
              key={area.resource}
              className="flex items-center justify-between gap-3 p-3"
            >
              <p className="text-sm font-medium">{area.label}</p>
              <div className="flex items-center gap-4 text-sm">
                {area.readKey && (
                  <label className="flex items-center gap-2 cursor-pointer">
                    <Checkbox
                      checked={selected.has(area.readKey)}
                      onCheckedChange={v => toggle(
                        area.readKey,
                        v === true,
                      )}
                    />
                    See
                  </label>
                )}
                {area.manageKey && (
                  <label className="flex items-center gap-2 cursor-pointer">
                    <Checkbox
                      checked={selected.has(area.manageKey)}
                      onCheckedChange={v => toggle(
                        area.manageKey,
                        v === true,
                      )}
                    />
                    Change
                  </label>
                )}
              </div>
            </div>
          ))}
          {shown.length === 0 && (
            <p className="p-6 text-sm text-center text-muted-foreground">No permissions match that search.</p>
          )}
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            variant="gradient"
            onClick={handleSave}
            disabled={saving}
          >
            {role ? "Save Changes" : "Create Role"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
