import type { SupabaseClient } from '@supabase/supabase-js'
import { isRole, type Role } from '../auth/roles.ts'
import { AdminApiError, functionErrorToAdminApiError, toAdminApiError } from '../lib/apiError.ts'

export interface AdminUser {
  id: string
  email: string
  displayName: string | null
  role: Role
  createdAt: string
  lastSyncedAt: string | null
  bannedUntil: string | null
}

interface UserRow {
  id: string
  email: string
  display_name: string | null
  role: string
  created_at: string
  last_synced_at: string | null
  banned_until: string | null
}

function toAdminUser(row: UserRow): AdminUser {
  if (!isRole(row.role)) throw new AdminApiError('unknown', '', `unexpected role ${row.role}`)
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    role: row.role,
    createdAt: row.created_at,
    lastSyncedAt: row.last_synced_at,
    bannedUntil: row.banned_until,
  }
}

export async function listUsers(client: SupabaseClient, search?: string): Promise<AdminUser[]> {
  try {
    const { data, error } = await client.rpc('admin_list_users', { p_search: search || null })
    if (error) throw error
    return ((data ?? []) as UserRow[]).map(toAdminUser)
  } catch (error) {
    throw toAdminApiError(error)
  }
}

export async function setUserRole(client: SupabaseClient, userId: string, role: Role): Promise<void> {
  try {
    const { error } = await client.rpc('admin_set_role', { p_user: userId, p_role: role })
    if (error) throw error
  } catch (error) {
    throw toAdminApiError(error)
  }
}

export async function setUserBanned(client: SupabaseClient, userId: string, banned: boolean): Promise<void> {
  try {
    const { error } = await client.functions.invoke('admin-users', {
      body: { action: banned ? 'ban' : 'unban', userId },
    })
    if (error) throw await functionErrorToAdminApiError(error)
  } catch (error) {
    throw toAdminApiError(error)
  }
}

export function isBanned(user: AdminUser, now: Date): boolean {
  return user.bannedUntil !== null && new Date(user.bannedUntil) > now
}
