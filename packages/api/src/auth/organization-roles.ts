import { queryOptions, useMutation } from '@tanstack/react-query'

import { axiosInstance } from '../lib/axios-instance'
import { queryClient } from '../lib/query-client'
import type { ServerResponse } from '../lib/types'

/** A tenant's predefined role and the permission keys it grants. */
export type PredefinedTenantRole = { role: string, permissions: string[], editable: false }
export type CustomTenantRole = {
  id: string
  name: string
  description: string | null
  permissions: string[]
  editable: true
  createdAt: string
  updatedAt: string
}
export type TenantRoles = { predefined: PredefinedTenantRole[], custom: CustomTenantRole[] }
/** A permission the caller may put into a role: their own. */
export type TenantPermission = { key: string, description: string }
export type TenantRoleBody = { name: string, description?: string, permissions: string[] }

const ROLES_KEY = ['organizationRoles'] as const
const PERMISSIONS_KEY = ['organizationRoles', 'permissions'] as const

export async function getOrganizationRoles() {
  const { data } = await axiosInstance.get<ServerResponse<TenantRoles>>('/auth/organization/roles')
  return data
}

export async function getOrganizationRolePermissions() {
  const { data } = await axiosInstance.get<ServerResponse<{ permissions: TenantPermission[] }>>('/auth/organization/roles/permissions')
  return data
}

export async function createOrganizationRole(body: TenantRoleBody) {
  const { data } = await axiosInstance.post<ServerResponse<CustomTenantRole>>('/auth/organization/roles', body)
  return data
}

export async function updateOrganizationRole({ id, ...body }: TenantRoleBody & { id: string }) {
  const { data } = await axiosInstance.patch<ServerResponse<CustomTenantRole>>(`/auth/organization/roles/${id}`, body)
  return data
}

export async function deleteOrganizationRole({ id }: { id: string }) {
  const { data } = await axiosInstance.delete<ServerResponse<{ roleId: string }>>(`/auth/organization/roles/${id}`)
  return data
}

/** A custom role id, or null to return the user to their predefined role. */
export async function assignOrganizationCustomRole({ userId, customRoleId }: { userId: string, customRoleId: string | null }) {
  const { data } = await axiosInstance.put<ServerResponse<{ userId: string, customRoleId: string | null }>>(
    `/auth/organization/users/${userId}/custom-role`,
    { customRoleId },
  )
  return data
}

export function getOrganizationRolesQueryOptions() {
  return queryOptions({ queryKey: ROLES_KEY, queryFn: getOrganizationRoles })
}

export function getOrganizationRolePermissionsQueryOptions() {
  return queryOptions({ queryKey: PERMISSIONS_KEY, queryFn: getOrganizationRolePermissions })
}

function invalidateRoles() {
  return queryClient.invalidateQueries({ queryKey: ROLES_KEY })
}

export function useCreateOrganizationRole() {
  return useMutation({ mutationFn: createOrganizationRole, onSuccess: invalidateRoles })
}

export function useUpdateOrganizationRole() {
  return useMutation({ mutationFn: updateOrganizationRole, onSuccess: invalidateRoles })
}

export function useDeleteOrganizationRole() {
  return useMutation({ mutationFn: deleteOrganizationRole, onSuccess: invalidateRoles })
}

export function useAssignOrganizationCustomRole() {
  return useMutation({
    mutationFn: assignOrganizationCustomRole,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['organizationUsers'] }),
  })
}
