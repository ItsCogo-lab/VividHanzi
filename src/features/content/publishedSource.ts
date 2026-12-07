import type { SupabaseConfig } from '../account/supabase.ts'
import type { ContentKind } from './types.ts'

export interface PublishedIndexEntry {
  contentId: string
  kind: ContentKind
  slug: string
  version: number
}

async function getRows(config: SupabaseConfig, fetchFn: typeof fetch, query: string): Promise<unknown[]> {
  const response = await fetchFn(`${config.url}/rest/v1/content_published?${query}`, {
    headers: {
      apikey: config.publishableKey,
      Authorization: `Bearer ${config.publishableKey}`,
    },
  })
  if (!response.ok) throw new Error(`Published content request failed (HTTP ${response.status})`)
  const rows: unknown = await response.json()
  if (!Array.isArray(rows)) throw new Error('Published content response is not a list')
  return rows
}

/** What is published, without the (large) data. */
export async function fetchPublishedIndex(
  config: SupabaseConfig,
  fetchFn: typeof fetch,
): Promise<PublishedIndexEntry[]> {
  const rows = (await getRows(config, fetchFn, 'select=content_id,kind,slug,version')) as {
    content_id: string
    kind: ContentKind
    slug: string
    version: number
  }[]
  return rows.map((row) => ({
    contentId: row.content_id,
    kind: row.kind,
    slug: row.slug,
    version: row.version,
  }))
}

/** The data of the given published content, by content id. */
export async function fetchPublishedData(
  config: SupabaseConfig,
  fetchFn: typeof fetch,
  contentIds: readonly string[],
): Promise<Map<string, unknown>> {
  if (contentIds.length === 0) return new Map()
  const rows = (await getRows(config, fetchFn, `select=content_id,data&content_id=in.(${contentIds.join(',')})`)) as {
    content_id: string
    data: unknown
  }[]
  return new Map(rows.map((row) => [row.content_id, row.data]))
}
