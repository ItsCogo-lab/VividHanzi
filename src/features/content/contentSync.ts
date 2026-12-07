import type { DictionaryCache } from '../dictionary/runtime/dictionaryCache.ts'
import type { PublishedIndexEntry } from './publishedSource.ts'
import type { PublishedContent } from './types.ts'

export type { PublishedIndexEntry }

export const MANIFEST_KEY = 'content:manifest'
const MANIFEST_SOURCE = 'vividhanzi-content-v1'

export interface SyncDeps {
  loadIndex: () => Promise<PublishedIndexEntry[]>
  loadData: (contentIds: readonly string[]) => Promise<Map<string, unknown>>
  cache: DictionaryCache
  now: () => number
}

export async function readManifest(cache: DictionaryCache): Promise<PublishedContent[]> {
  const entry = await cache.get<PublishedContent[]>(MANIFEST_KEY)
  return Array.isArray(entry?.data) ? entry.data : []
}

/**
 * Brings the cached published content up to date: downloads only new or
 * changed entries, and keeps the ones that were unpublished (as retired).
 * Offline or on error it returns what is cached; it never throws.
 */
export async function syncPublishedContent(deps: SyncDeps): Promise<PublishedContent[]> {
  const cached = await readManifest(deps.cache)
  let index: PublishedIndexEntry[]
  try {
    index = await deps.loadIndex()
  } catch {
    return cached
  }

  const cachedById = new Map(cached.map((item) => [item.contentId, item]))
  const stale = index.filter((entry) => {
    const old = cachedById.get(entry.contentId)
    return !old || old.version !== entry.version
  })
  let downloaded = new Map<string, unknown>()
  try {
    downloaded = await deps.loadData(stale.map((entry) => entry.contentId))
  } catch {
    // Keep the old copies below
  }

  const items: PublishedContent[] = []
  for (const entry of index) {
    const old = cachedById.get(entry.contentId)
    if (downloaded.has(entry.contentId)) {
      items.push({
        ...entry,
        data: downloaded.get(entry.contentId),
        retired: false,
      })
    } else if (old) {
      // Unchanged, or the download failed: keep the cached copy
      items.push({ ...old, retired: false })
    }
  }
  const listed = new Set(index.map((entry) => entry.contentId))
  for (const old of cached) {
    if (!listed.has(old.contentId)) items.push({ ...old, retired: true })
  }

  await deps.cache.set({
    key: MANIFEST_KEY,
    data: items,
    fetchedAt: deps.now(),
    source: MANIFEST_SOURCE,
  })
  return items
}
