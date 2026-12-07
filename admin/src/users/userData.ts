import type { SupabaseClient } from '@supabase/supabase-js'
import type { DescribeItem } from '../../../src/features/export/exportData.ts'
import { buildStudySummary } from '../../../src/features/export/exportData.ts'
import { loadCustomSets } from '../../../src/features/customSets/storage.ts'
import { loadProgress } from '../../../src/features/progress/storage.ts'
import { loadSettings } from '../../../src/features/settings/settings.ts'
import { parseSnapshot, writeSnapshot, type Snapshot } from '../../../src/features/sync/snapshot.ts'
import { createMemoryStorage } from '../../../src/lib/storage.ts'
import { isRole, type Role } from '../auth/roles.ts'
import { AdminApiError, toAdminApiError } from '../lib/apiError.ts'

/** What the user's app synced to the cloud, and when; `null` if it never did. */
export async function loadUserSnapshot(
  client: SupabaseClient,
  userId: string,
): Promise<{ snapshot: Snapshot; updatedAt: string } | null> {
  try {
    const { data, error } = await client
      .from('user_data')
      .select('data, updated_at')
      .eq('user_id', userId)
      .maybeSingle()
    if (error) throw error
    if (!data) return null
    const row = data as { data: unknown; updated_at: string }
    return { snapshot: parseSnapshot(row.data), updatedAt: row.updated_at }
  } catch (error) {
    throw toAdminApiError(error)
  }
}

/** The email and role of a user; `null` if there is no such profile. */
export async function loadUserProfile(
  client: SupabaseClient,
  userId: string,
): Promise<{ email: string; role: Role } | null> {
  try {
    const { data, error } = await client.from('profiles').select('email, role').eq('id', userId).maybeSingle()
    if (error) throw error
    if (!data) return null
    const row = data as { email: string; role: string }
    if (!isRole(row.role)) throw new AdminApiError('unknown', '', `unexpected role ${row.role}`)
    return { email: row.email, role: row.role }
  } catch (error) {
    throw toAdminApiError(error)
  }
}

/** The snapshot read the way the app reads its own storage (validated, with defaults). */
export function readSnapshotData(snapshot: Snapshot) {
  const storage = createMemoryStorage()
  writeSnapshot(snapshot, storage)
  return { progress: loadProgress(storage), settings: loadSettings(storage), customSets: loadCustomSets(storage) }
}

/** The Markdown study summary the app's Export screen would produce for this snapshot. */
export function summarizeSnapshot(snapshot: Snapshot, describe: DescribeItem, now: Date): string {
  const { progress, settings, customSets } = readSnapshotData(snapshot)
  return buildStudySummary(progress, settings, customSets, describe, now)
}
