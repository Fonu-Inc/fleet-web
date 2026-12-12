import type { OrganizationUser } from "@truckmoov/api/auth";
import type { CustomTenantRole } from "@truckmoov/api/auth/organization-roles";
import type {
  FilterField, FilterValues,
} from "@/components/shadcn/table-toolbar";
import type { MatrixRole } from "@/features/settings/utils/roleAccess";
import { useQuery } from "@tanstack/react-query";
import {
  getOrganizationUsersQueryOptions,
  useChangeRole,
  useDeleteOrganizationUser,
  useInviteUser,
  useResendOrgInvite,
  useRevokePendingInvite,
  UserRole,
  useUpdateOrganizationUser,
  useUpdateOrganizationUserStatus,
  useUpdatePendingInvite,
} from "@truckmoov/api/auth";
import {
  getOrganizationRolePermissionsQueryOptions,
  getOrganizationRolesQueryOptions,
  useAssignOrganizationCustomRole,
  useDeleteOrganizationRole,
} from "@truckmoov/api/auth/organization-roles";
import {
  debounce, getInitials,
} from "@truckmoov/app-core/utils/general-utils";
import { formatRelative } from "@truckmoov/app-core/utils/time-utils";
import { useFeatures } from "@truckmoov/reusables/hooks/useFeatures";
import {
  ChevronDown, ChevronUp, Clock, Mail, MoreHorizontal, Pencil, Plus, Shield, Trash2, UserCheck, UserX,
} from "lucide-react";
import {
  useEffect, useMemo, useState,
} from "react";
import { toast } from "sonner";
import { z } from "zod";
import {
  Avatar, AvatarFallback,
} from "@/components/shadcn/avatar";
import { Button } from "@/components/shadcn/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/shadcn/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/shadcn/dropdown-menu";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn/select";
import { Skeleton } from "@/components/shadcn/skeleton";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/shadcn/table";
import { TableToolbar } from "@/components/shadcn/table-toolbar";
import { useIsOwnerOperatorAccount } from "@/features/auth/hooks/useOrganizationType";
import { useAuthStore } from "@/features/auth/stores/authStore";
import { getRoleLabel } from "@/features/auth/utils/role-label";
import { FleetTablePager } from "@/features/fleet/components/ui/FleetTablePager";
import { useClientPage } from "@/features/fleet/utils/useClientPage";
import { RolePermissionsMatrix } from "@/features/settings/components/ui/RolePermissionsMatrix";
import { TenantRoleEditorDialog } from "@/features/settings/components/ui/TenantRoleEditorDialog";
import { permissionAreas } from "@/features/settings/utils/roleAccess";
import { canManageOrganizationUsers } from "@/features/settings/utils/userManagementPermissions";

type RoleOption = {
  value: UserRole; label: string;
};

/** The standard team roles a fleet or enterprise admin can hand out. */
const TEAM_ROLES: RoleOption[] = [
  {
    value: UserRole.OPERATIONS_MANAGER, label: "Operations Manager - Run day-to-day operations",
  },
  {
    value: UserRole.DISPATCHER, label: "Dispatcher - Assign jobs & track drivers",
  },
  {
    value: UserRole.FINANCE_VIEWER, label: "Finance Viewer - Billing, invoices & wallet",
  },
];

/**
 * Who each admin role may invite. `/settings` is admin-only (see sidebarNav),
 * so the signed-in role is the whole org context — no separate org-type axis.
 * OWNER_OPERATOR is absent: those accounts are single-user.
 *
 * ponytail: the old "Maintenance Supervisor" and "Analyst" options are gone —
 * the backend has no matching role, so those invites silently landed as
 * something else. Add them back when `UserRole` gains SUPERVISOR / ANALYST.
 */
const INVITE_ROLES_BY_ADMIN_ROLE: Partial<Record<UserRole, RoleOption[]>> = {
  ENTERPRISE_ADMIN: TEAM_ROLES,
  OWNER_OPERATOR: TEAM_ROLES.filter(o => o.value !== UserRole.DISPATCHER),
  AGGREGATOR_ADMIN: [
    {
      value: UserRole.OPERATIONS_MANAGER, label: "Operations Manager - Cross-fleet coordination",
    },
    {
      value: UserRole.FINANCE_VIEWER, label: "Finance Viewer - Reporting & insights",
    },
  ],
};

type TenantUser = {
  id: string;
  /** Set on a pending invite: there is no account yet, so the invite routes apply. */
  inviteId: string | null;
  name: string;
  email: string;
  role: UserRole;
  customRoleId: string | null;
  status: string;
  lastActive: string;
  accountStatus: string;
};

// The design app's role badge tints. Dispatcher takes the audit log's Dispatcher tint.
const roleColors: Partial<Record<UserRole, string>> = {
  ENTERPRISE_ADMIN: "bg-primary/15 text-primary border-primary/30",
  AGGREGATOR_ADMIN: "bg-primary/15 text-primary border-primary/30",
  OWNER_OPERATOR: "bg-primary/15 text-primary border-primary/30",
  OPERATIONS_MANAGER: "bg-accent/15 text-accent border-accent/30",
  DISPATCHER: "bg-warning/15 text-warning border-warning/30",
  FINANCE_VIEWER: "bg-success/15 text-success border-success/30",
};
const DEFAULT_ROLE_COLOR = "bg-muted text-muted-foreground border-border";

/** The org admin roles: their row shows "Account owner" instead of the row menu. */
const OWNER_ROLES: UserRole[] = [
  UserRole.ENTERPRISE_ADMIN,
  UserRole.AGGREGATOR_ADMIN,
  UserRole.OWNER_OPERATOR,
];

/** Predefined roles shown beside the admin's own: the team roles any organisation can hold. */
const TEAM_ROLE_KEYS: string[] = [
  UserRole.OPERATIONS_MANAGER,
  UserRole.DISPATCHER,
  UserRole.FINANCE_VIEWER,
];
const NO_CUSTOM_ROLE = "none";

const USER_COLUMN_COUNT = 5;

const inviteEmailSchema = z.string().trim().min(
  1,
  "Email is required",
).email("Enter a valid email address");

const statusColors: Record<string, string> = {
  active: "bg-success/20 text-success border-success/30",
  invited: "bg-warning/20 text-warning border-warning/30",
  inactive: "bg-destructive/20 text-destructive border-destructive/30",
};
const STATUS_LABELS: Record<string, string> = {
  active: "Active",
  invited: "Invited",
  inactive: "Disabled",
};

/**
 * `/settings/users` — team members. The route is the gate now: the members
 * query fires when this page mounts, where it used to hang off the active tab.
 */
export default function UsersSettingsPage() {
  const user = useAuthStore(s => s.user);
  // ponytail: the signed-in role IS the org context here — /settings is admin-only
  // and each admin role maps 1:1 to an org type, so there is nothing to look up.
  const currentRole = user?.role;
  const canManage = canManageOrganizationUsers(currentRole);
  const inviteRoleOptions = (currentRole && INVITE_ROLES_BY_ADMIN_ROLE[currentRole]) || [];
  const ownerOperatorAccount = useIsOwnerOperatorAccount();
  const { isEnabled } = useFeatures();
  const invitesOn = isEnabled(ownerOperatorAccount ? "invites_owner_operator" : "invites_enterprise");
  const canInviteUsers = canManage && invitesOn && inviteRoleOptions.length > 0;
  const defaultInviteRole: UserRole = inviteRoleOptions[0]?.value ?? UserRole.FINANCE_VIEWER;

  const [
    isInviteDialogOpen,
    setIsInviteDialogOpen,
  ] = useState(false);
  const [
    inviteEmail,
    setInviteEmail,
  ] = useState("");
  const [
    inviteEmailError,
    setInviteEmailError,
  ] = useState<string | null>(null);
  const [
    inviteName,
    setInviteName,
  ] = useState("");
  const [
    inviteNameError,
    setInviteNameError,
  ] = useState<string | null>(null);
  const [
    inviteRole,
    setInviteRole,
  ] = useState(defaultInviteRole);

  // Keep inviteRole valid when the signed-in role changes
  useEffect(
    () => {
      if (!inviteRoleOptions.some(r => r.value === inviteRole)) {
        setInviteRole(defaultInviteRole);
      }
    },
    [currentRole],
  );

  // Edit user state
  const [
    isEditDialogOpen,
    setIsEditDialogOpen,
  ] = useState(false);
  const [
    editingUser,
    setEditingUser,
  ] = useState<TenantUser | null>(null);
  const [
    editName,
    setEditName,
  ] = useState("");
  const [
    editRole,
    setEditRole,
  ] = useState<UserRole>(UserRole.FINANCE_VIEWER);
  const [
    editCustomRole,
    setEditCustomRole,
  ] = useState<string>(NO_CUSTOM_ROLE);
  const [
    rolesExpanded,
    setRolesExpanded,
  ] = useState(false);
  const [
    roleEditor,
    setRoleEditor,
  ] = useState<{
    open: boolean; role: CustomTenantRole | null;
  }>({
    open: false, role: null,
  });
  const [
    deletingRole,
    setDeletingRole,
  ] = useState<CustomTenantRole | null>(null);

  /**
   * Roles offered when editing a member: the signed-in admin's own role + the
   * invitable roles, plus the member's current role so it always has a matching
   * option. The admin entry is omitted for anyone who can't invite, so a
   * non-admin reaching this page doesn't see e.g. "Dispatcher - Full access".
   */
  const editRoleOptions: RoleOption[] = [
    ...(canInviteUsers && currentRole
      ? [
          {
            value: currentRole, label: `${getRoleLabel(currentRole)} - Full access`,
          },
        ]
      : []),
    ...inviteRoleOptions,
  ];
  if (!editRoleOptions.some(o => o.value === editRole)) {
    editRoleOptions.push({
      value: editRole, label: getRoleLabel(editRole),
    });
  }

  // Remove user state
  const [
    isRemoveDialogOpen,
    setIsRemoveDialogOpen,
  ] = useState(false);
  const [
    removingUser,
    setRemovingUser,
  ] = useState<TenantUser | null>(null);

  // Team members table toolbar state. Declared here so the query below can key
  // off it — server-side search / status / role filter.
  const [
    teamSearch,
    setTeamSearch,
  ] = useState("");
  const [
    debouncedSearch,
    setDebouncedSearch,
  ] = useState("");
  const [
    teamStatus,
    setTeamStatus,
  ] = useState<string>("all");
  const [
    teamFilters,
    setTeamFilters,
  ] = useState<FilterValues>({});

  // Debounce the search input so keystrokes don't fan out to a request each.
  // Cancel a pending trailing call on unmount / re-run.
  const debouncedSetSearch = useMemo(
    () => debounce(
      (v: string) => setDebouncedSearch(v.trim()),
      300,
    ),
    [],
  );
  useEffect(
    () => () => debouncedSetSearch.cancel(),
    [debouncedSetSearch],
  );
  useEffect(
    () => {
      debouncedSetSearch(teamSearch);
    },
    [
      teamSearch,
      debouncedSetSearch,
    ],
  );

  const roleFilter = teamFilters.role;
  const activeRoleFilter
    = roleFilter?.enabled && roleFilter.value ? (roleFilter.value as UserRole) : undefined;
  const organizationUsersQuery = useQuery(
    getOrganizationUsersQueryOptions({
      params: {
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
        ...(teamStatus === "active" || teamStatus === "inactive" || teamStatus === "invited"
          ? { status: teamStatus }
          : {}),
        ...(activeRoleFilter ? { role: activeRoleFilter } : {}),
      },
    }),
  );
  const inviteUserMutation = useInviteUser();
  const updateUserMutation = useUpdateOrganizationUser();
  const changeRoleMutation = useChangeRole();
  const deleteUserMutation = useDeleteOrganizationUser();
  const updateStatusMutation = useUpdateOrganizationUserStatus();
  const resendInviteMutation = useResendOrgInvite();
  const updateInviteMutation = useUpdatePendingInvite();
  const revokeInviteMutation = useRevokePendingInvite();
  const assignCustomRoleMutation = useAssignOrganizationCustomRole();
  const deleteRoleMutation = useDeleteOrganizationRole();
  const rolesQuery = useQuery(getOrganizationRolesQueryOptions());
  const permissionsQuery = useQuery(getOrganizationRolePermissionsQueryOptions());
  const customRoles = rolesQuery.data?.data.custom ?? [];
  const customRoleNames = new Map(customRoles.map(r => [
    r.id,
    r.name,
  ]));
  const areas = useMemo(
    () => permissionAreas(permissionsQuery.data?.data.permissions ?? []),
    [permissionsQuery.data],
  );
  const matrixRoles: MatrixRole[] = [
    ...(rolesQuery.data?.data.predefined ?? [])
      .filter(r => r.role === currentRole || TEAM_ROLE_KEYS.includes(r.role))
      .map(r => ({
        key: r.role, label: getRoleLabel(r.role as UserRole), permissions: new Set(r.permissions),
      })),
    ...customRoles.map(r => ({
      key: r.id, label: r.name, permissions: new Set(r.permissions),
    })),
  ];
  const rolesError = rolesQuery.isError
    ? rolesQuery.error.message
    : permissionsQuery.isError ? permissionsQuery.error.message : null;

  const tenantUsers: TenantUser[] = (organizationUsersQuery.data?.data.users ?? []).map(
    (organizationUser: OrganizationUser) => ({
      id: organizationUser.userId ?? organizationUser.inviteId ?? organizationUser.email,
      inviteId: organizationUser.inviteId ?? null,
      name: organizationUser.profile?.fullName || organizationUser.email,
      email: organizationUser.email,
      role: organizationUser.role,
      customRoleId: organizationUser.customRoleId ?? null,
      status: organizationUser.status,
      lastActive: organizationUser.online
        ? "Online now"
        : formatRelative(
            organizationUser.lastActiveAt,
            "Never",
          ),
      accountStatus: organizationUser.accountStatus,
    }),
  );
  const isLoadingUsers = organizationUsersQuery.isLoading;
  const isInviting = inviteUserMutation.isPending;
  const isUpdatingUser = updateUserMutation.isPending || changeRoleMutation.isPending || updateInviteMutation.isPending || assignCustomRoleMutation.isPending;
  const isRemovingUser = deleteUserMutation.isPending || revokeInviteMutation.isPending;

  const handleInviteUser = async () => {
    const fullName = inviteName.trim();
    if (fullName.length < 2) {
      setInviteNameError("Enter the full name.");
      return;
    }
    const parsed = inviteEmailSchema.safeParse(inviteEmail);
    if (!parsed.success) {
      setInviteEmailError(parsed.error.issues[0].message);
      return;
    }
    inviteUserMutation.mutate(
      {
        data: {
          email: parsed.data,
          role: inviteRole,
          fullName,
        },
      },
      {
        onSuccess: () => {
          toast.success("Invitation sent");
          setInviteEmail("");
          setInviteName("");
          setIsInviteDialogOpen(false);
        },
        onError: error => toast.error(error.message),
      },
    );
  };

  // Open edit dialog for a user
  const handleEditUser = (tenantUser: TenantUser) => {
    setEditingUser(tenantUser);
    setEditName(tenantUser.name);
    setEditRole(tenantUser.role);
    setEditCustomRole(tenantUser.customRoleId ?? NO_CUSTOM_ROLE);
    setIsEditDialogOpen(true);
  };

  // Save user changes
  const handleSaveUser = async () => {
    if (!editingUser)
      return;
    const nextRole = editRole;
    const currentRole = editingUser.role;

    if (editingUser.inviteId) {
      if (nextRole === currentRole) {
        toast.success("No changes to save");
        setIsEditDialogOpen(false);
        return;
      }
      updateInviteMutation.mutate(
        {
          id: editingUser.inviteId, data: { role: nextRole },
        },
        {
          onSuccess: () => {
            toast.success("Invitation updated");
            setIsEditDialogOpen(false);
          },
          onError: error => toast.error(error.message),
        },
      );
      return;
    }

    try {
      const updates: Promise<unknown>[] = [];
      if (editName.trim() !== editingUser.name) {
        updates.push(
          updateUserMutation.mutateAsync({
            id: editingUser.id,
            data: { fullName: editName.trim() },
          }),
        );
      }
      if (nextRole !== currentRole) {
        await changeRoleMutation.mutateAsync({
          data: {
            targetUserId: editingUser.id, newRole: nextRole,
          },
        });
        updates.push(Promise.resolve());
      }
      const nextCustomRole = editCustomRole === NO_CUSTOM_ROLE ? null : editCustomRole;
      if (nextCustomRole !== editingUser.customRoleId) {
        updates.push(
          assignCustomRoleMutation.mutateAsync({
            userId: editingUser.id, customRoleId: nextCustomRole,
          }),
        );
      }
      await Promise.all(updates);
      toast.success(updates.length ? "User updated" : "No changes to save");
      setIsEditDialogOpen(false);
    }
    catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to update user");
    }
  };

  // Open remove confirmation dialog
  const handleOpenRemoveDialog = (tenantUser: TenantUser) => {
    setRemovingUser(tenantUser);
    setIsRemoveDialogOpen(true);
  };

  // Remove user
  const handleRemoveUser = async () => {
    if (!removingUser)
      return;
    const callbacks = {
      onSuccess: () => {
        toast.success(removingUser.inviteId ? "Invitation revoked" : "User removed");
        setIsRemoveDialogOpen(false);
        setRemovingUser(null);
      },
      onError: (error: { message: string }) => toast.error(error.message),
    };
    if (removingUser.inviteId) {
      revokeInviteMutation.mutate(
        { id: removingUser.inviteId },
        callbacks,
      );
    }
    else {
      deleteUserMutation.mutate(
        { id: removingUser.id },
        callbacks,
      );
    }
  };

  const handleToggleUserStatus = (tenantUser: TenantUser) => {
    const accountStatus = tenantUser.accountStatus === "disabled" ? "enabled" : "disabled";
    updateStatusMutation.mutate(
      {
        id: tenantUser.id, data: { accountStatus },
      },
      {
        onSuccess: () => toast.success(`User ${accountStatus}`),
        onError: error => toast.error(error.message),
      },
    );
  };

  const handleResendInvite = (tenantUser: TenantUser) => {
    resendInviteMutation.mutate(
      { data: { email: tenantUser.email } },
      {
        onSuccess: () => toast.success("Invitation resent"),
        onError: error => toast.error(error.message),
      },
    );
  };

  // The design app's last column: "Account owner" on the org's admin, the row menu on everyone else.
  const renderActions = (tenantUser: TenantUser) => {
    if (OWNER_ROLES.includes(tenantUser.role))
      return <span className="text-xs text-muted-foreground">Account owner</span>;
    if (!canManage)
      return null;
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
          >
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => handleEditUser(tenantUser)}>
            <Pencil className="h-4 w-4 mr-2" />
            Edit User
          </DropdownMenuItem>
          {tenantUser.status === "invited" && invitesOn && (
            <DropdownMenuItem
              onClick={() => handleResendInvite(tenantUser)}
              disabled={resendInviteMutation.isPending}
            >
              <Mail className="h-4 w-4 mr-2" />
              Resend Invite
            </DropdownMenuItem>
          )}
          {/* A pending invite has no account to disable yet: revoke it with Remove instead. */}
          <DropdownMenuItem
            onClick={() => handleToggleUserStatus(tenantUser)}
            disabled={updateStatusMutation.isPending || !!tenantUser.inviteId}
          >
            {tenantUser.accountStatus === "disabled"
              ? <UserCheck className="h-4 w-4 mr-2" />
              : <UserX className="h-4 w-4 mr-2" />}
            {tenantUser.accountStatus === "disabled" ? "Enable User" : "Disable User"}
          </DropdownMenuItem>
          <DropdownMenuItem
            className="text-destructive"
            onClick={() => handleOpenRemoveDialog(tenantUser)}
          >
            <Trash2 className="h-4 w-4 mr-2" />
            Remove
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  };

  const hasActiveFilters = !!debouncedSearch || teamStatus !== "all" || !!activeRoleFilter;
  const usersPage = useClientPage(tenantUsers);

  // Role filter offers every tenant-facing role — a stable option list, so the
  // dropdown doesn't reshape as the current page's results narrow. Admin roles
  // (SUPER/SYSTEM/PLATFORM) are backend-only and never appear as tenant users.
  const teamFilterFields: FilterField[] = [
    {
      type: "select",
      key: "role",
      label: "Role",
      options: (Object.values(UserRole) as UserRole[])
        .filter(
          r => r !== UserRole.SUPER_ADMIN && r !== UserRole.SYSTEM_ADMIN && r !== UserRole.PLATFORM_ADMIN,
        )
        .map(role => ({
          value: role, label: getRoleLabel(role),
        })),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Team Members</h3>
          <p className="text-sm text-muted-foreground">Manage who has access to your organization</p>
        </div>
        {canInviteUsers && (
          <Dialog
            open={isInviteDialogOpen}
            onOpenChange={(open) => {
              setIsInviteDialogOpen(open);
              if (!open)
                setInviteEmailError(null);
            }}
          >
            <DialogTrigger asChild>
              <Button variant="gradient">
                <Plus className="h-4 w-4 mr-2" />
                Invite User
              </Button>
            </DialogTrigger>
            <DialogContent className="bg-card border-border">
              <DialogHeader>
                <DialogTitle>Invite Team Member</DialogTitle>
                <DialogDescription>Send an invitation to join your organization</DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label
                    htmlFor="inviteName"
                    required
                    className={inviteNameError ? "text-destructive" : undefined}
                  >
                    Full Name
                  </Label>
                  <Input
                    id="inviteName"
                    placeholder="Jane Doe"
                    value={inviteName}
                    onChange={(e) => {
                      setInviteName(e.target.value);
                      setInviteNameError(null);
                    }}
                    aria-invalid={Boolean(inviteNameError)}
                    aria-describedby={inviteNameError ? "inviteName-error" : undefined}
                  />
                  {inviteNameError && (
                    <p
                      id="inviteName-error"
                      className="text-sm font-medium text-destructive"
                    >
                      {inviteNameError}
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label
                    htmlFor="inviteEmail"
                    required
                    className={inviteEmailError ? "text-destructive" : undefined}
                  >
                    Email Address
                  </Label>
                  <Input
                    id="inviteEmail"
                    type="email"
                    placeholder="colleague@company.com"
                    value={inviteEmail}
                    onChange={(e) => {
                      setInviteEmail(e.target.value);
                      setInviteEmailError(null);
                    }}
                    aria-invalid={Boolean(inviteEmailError)}
                    aria-describedby={inviteEmailError ? "inviteEmail-error" : undefined}
                  />
                  {inviteEmailError && (
                    <p
                      id="inviteEmail-error"
                      className="text-sm font-medium text-destructive"
                    >
                      {inviteEmailError}
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="inviteRole">Role</Label>
                  <Select
                    value={inviteRole}
                    onValueChange={v => setInviteRole(v as UserRole)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {inviteRoleOptions.map(opt => (
                        <SelectItem
                          key={opt.value}
                          value={opt.value}
                        >
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex justify-end gap-3">
                <Button
                  variant="outline"
                  onClick={() => {
                    setIsInviteDialogOpen(false);
                    setInviteEmailError(null);
                  }}
                  disabled={isInviting}
                >
                  Cancel
                </Button>
                <Button
                  variant="gradient"
                  onClick={handleInviteUser}
                  disabled={isInviting}
                >
                  {isInviting ? "Sending..." : "Send Invitation"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        )}
      </div>

      <div className="rounded-2xl surface-sleek text-card-foreground bg-card/50 border-border/50">
        <div className="flex flex-col space-y-1.5 p-6 pb-4">
          <TableToolbar
            search={teamSearch}
            onSearchChange={setTeamSearch}
            searchPlaceholder="Search by name or email..."
            status={teamStatus}
            onStatusChange={setTeamStatus}
            statusOptions={[
              {
                value: "all", label: "All statuses",
              },
              {
                value: "active", label: "Active",
              },
              {
                value: "inactive", label: "Disabled",
              },
              {
                value: "invited", label: "Invited",
              },
            ]}
            filterEntity="team members"
            filterFields={teamFilterFields}
            filterValues={teamFilters}
            onFiltersApply={setTeamFilters}
          />
        </div>
        <Table>
          <TableHeader>
            <TableRow className="border-border/50 hover:bg-transparent">
              <TableHead>User</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Last Active</TableHead>
              <TableHead className="w-[60px]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoadingUsers
              ? Array.from({ length: 5 }).map((_, i) => (
                  <TableRow
                    key={`skeleton-${i}`}
                    className="border-border/50"
                  >
                    {Array.from({ length: USER_COLUMN_COUNT }).map((__, j) => (
                      <TableCell key={j}>
                        <Skeleton className="h-4 w-full" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              : organizationUsersQuery.isError
                ? (
                    <TableRow>
                      <TableCell
                        colSpan={USER_COLUMN_COUNT}
                        className="text-center py-8"
                      >
                        <p className="text-destructive">Unable to load team members.</p>
                        <Button
                          variant="link"
                          className="mt-1"
                          onClick={() => organizationUsersQuery.refetch()}
                        >
                          Retry
                        </Button>
                      </TableCell>
                    </TableRow>
                  )
                : tenantUsers.length === 0
                  ? (
                      <TableRow>
                        <TableCell
                          colSpan={USER_COLUMN_COUNT}
                          className="text-center py-8 text-muted-foreground"
                        >
                          {hasActiveFilters ? "No team members match your filters." : "No team members yet. Invite someone to get started."}
                        </TableCell>
                      </TableRow>
                    )
                  : usersPage.pageRows.map(tenantUser => (
                      <TableRow
                        key={tenantUser.id}
                        className="border-border/50"
                      >
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <Avatar className="h-8 w-8">
                              <AvatarFallback className="bg-gradient-to-br from-primary to-accent text-xs">
                                {getInitials(tenantUser.name)}
                              </AvatarFallback>
                            </Avatar>
                            <div>
                              <p className="font-medium">{tenantUser.name}</p>
                              <p className="text-sm text-muted-foreground">{tenantUser.email}</p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 gap-1 font-medium ${roleColors[tenantUser.role] ?? DEFAULT_ROLE_COLOR}`}>
                            <Shield className="h-3 w-3" />
                            {(tenantUser.customRoleId && customRoleNames.get(tenantUser.customRoleId)) || getRoleLabel(tenantUser.role)}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 shadow-sm hover:bg-primary/90 ${statusColors[tenantUser.status] ?? ""}`}>
                            {STATUS_LABELS[tenantUser.status] ?? tenantUser.status}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1 text-sm text-muted-foreground">
                            <Clock className="h-3 w-3" />
                            {tenantUser.lastActive}
                          </div>
                        </TableCell>
                        <TableCell>{renderActions(tenantUser)}</TableCell>
                      </TableRow>
                    ))}
          </TableBody>
        </Table>
        <FleetTablePager
          page={usersPage.page}
          pageSize={usersPage.pageSize}
          total={usersPage.total}
          onPageChange={usersPage.setPage}
        />
      </div>

      {/* Edit User Dialog */}
      <Dialog
        open={isEditDialogOpen}
        onOpenChange={setIsEditDialogOpen}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit User</DialogTitle>
            <DialogDescription>
              Update user details and permissions
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="editName">Full Name</Label>
              <Input
                id="editName"
                placeholder="Enter full name"
                value={editingUser?.inviteId ? "" : editName}
                onChange={e => setEditName(e.target.value)}
                disabled={!!editingUser?.inviteId}
                className={editingUser?.inviteId ? "bg-muted" : undefined}
              />
              {editingUser?.inviteId && <p className="text-xs text-muted-foreground">They add their name when they accept the invite</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="editEmail">Email</Label>
              <Input
                id="editEmail"
                value={editingUser?.email || ""}
                disabled
                className="bg-muted"
              />
              <p className="text-xs text-muted-foreground">Email cannot be changed</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="editRole">Role</Label>
              <Select
                value={editRole}
                onValueChange={v => setEditRole(v as UserRole)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {editRoleOptions.map(opt => (
                    <SelectItem
                      key={opt.value}
                      value={opt.value}
                    >
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {!editingUser?.inviteId && customRoles.length > 0 && (
              <div className="space-y-2">
                <Label htmlFor="editCustomRole">Custom Role</Label>
                <Select
                  value={editCustomRole}
                  onValueChange={setEditCustomRole}
                >
                  <SelectTrigger id="editCustomRole">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NO_CUSTOM_ROLE}>None: use the role above</SelectItem>
                    {customRoles.map(role => (
                      <SelectItem
                        key={role.id}
                        value={role.id}
                      >
                        {role.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">A custom role replaces the permissions of the role above</p>
              </div>
            )}
          </div>
          <div className="flex justify-end gap-3">
            <Button
              variant="outline"
              onClick={() => setIsEditDialogOpen(false)}
              disabled={isUpdatingUser}
            >
              Cancel
            </Button>
            <Button
              variant="gradient"
              onClick={handleSaveUser}
              disabled={isUpdatingUser}
            >
              {isUpdatingUser ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Remove User Confirmation Dialog */}
      <Dialog
        open={isRemoveDialogOpen}
        onOpenChange={setIsRemoveDialogOpen}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{removingUser?.inviteId ? "Revoke Invitation" : "Remove User"}</DialogTitle>
            <DialogDescription>
              {removingUser?.inviteId
                ? `Revoke the invitation sent to ${removingUser.email}? The invite link will stop working.`
                : `Are you sure you want to remove ${removingUser?.name} from your organization? They will lose access to all resources.`}
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-3 pt-4">
            <Button
              variant="outline"
              onClick={() => {
                setIsRemoveDialogOpen(false);
                setRemovingUser(null);
              }}
              disabled={isRemovingUser}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleRemoveUser}
              disabled={isRemovingUser}
            >
              {isRemovingUser
                ? (removingUser?.inviteId ? "Revoking..." : "Removing...")
                : (removingUser?.inviteId ? "Revoke Invitation" : "Remove User")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <div className="space-y-6">
        <div className="rounded-2xl surface-sleek text-card-foreground">
          <div className="flex flex-col space-y-1.5 p-6 pb-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-semibold tracking-tight text-foreground font-display flex items-center gap-2 text-base">
                  <Shield className="h-4 w-4 text-primary" />
                  {rolesQuery.isPending ? "Roles" : `Roles (${matrixRoles.length})`}
                </h3>
                <p className="text-sm text-muted-foreground">Your organisation&apos;s roles, what they do, and the permissions assigned to each.</p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  disabled={matrixRoles.length === 0}
                  onClick={() => setRolesExpanded(v => !v)}
                >
                  {rolesExpanded ? <ChevronUp className="h-4 w-4 mr-2" /> : <ChevronDown className="h-4 w-4 mr-2" />}
                  {rolesExpanded ? "Hide roles" : "View all roles"}
                </Button>
                {canManage && (
                  <Button
                    variant="outline"
                    disabled={areas.length === 0}
                    onClick={() => setRoleEditor({
                      open: true, role: null,
                    })}
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Create New Role
                  </Button>
                )}
              </div>
            </div>
          </div>
          {rolesExpanded && (
            <div className="px-6 pb-6 divide-y divide-border/50">
              {matrixRoles.map((role) => {
                const custom = customRoles.find(r => r.id === role.key);
                return (
                  <div
                    key={role.key}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <div>
                      <p className="text-sm font-medium">
                        {role.label}
                        <span className="ml-2 text-xs text-muted-foreground">{custom ? "Custom" : "Predefined"}</span>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {custom?.description ? `${custom.description} · ` : ""}
                        {`${role.permissions.size} permission${role.permissions.size === 1 ? "" : "s"}`}
                      </p>
                    </div>
                    {custom && canManage && (
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Edit ${custom.name}`}
                          onClick={() => setRoleEditor({
                            open: true, role: custom,
                          })}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Delete ${custom.name}`}
                          onClick={() => setDeletingRole(custom)}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
        <RolePermissionsMatrix
          roles={matrixRoles}
          areas={areas}
          loading={rolesQuery.isPending || permissionsQuery.isPending}
          error={rolesError}
        />
        <TenantRoleEditorDialog
          open={roleEditor.open}
          role={roleEditor.role}
          areas={areas}
          onOpenChange={open => setRoleEditor(current => ({
            ...current, open,
          }))}
        />
        <Dialog
          open={!!deletingRole}
          onOpenChange={open => !open && setDeletingRole(null)}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Delete Role</DialogTitle>
              <DialogDescription>
                {`Delete ${deletingRole?.name ?? "this role"}? A role somebody still holds cannot be deleted.`}
              </DialogDescription>
            </DialogHeader>
            <div className="flex justify-end gap-3 pt-4">
              <Button
                variant="outline"
                onClick={() => setDeletingRole(null)}
                disabled={deleteRoleMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                disabled={deleteRoleMutation.isPending}
                onClick={() => deletingRole && deleteRoleMutation.mutate(
                  { id: deletingRole.id },
                  {
                    onSuccess: () => {
                      toast.success(`${deletingRole.name} deleted`);
                      setDeletingRole(null);
                    },
                    onError: error => toast.error(error.message),
                  },
                )}
              >
                {deleteRoleMutation.isPending ? "Deleting..." : "Delete Role"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
