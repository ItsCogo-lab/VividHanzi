import type { SupabaseClient } from '@supabase/supabase-js'
import { parseCourseContent } from '../../../src/features/content/course.ts'
import { parseGrammarContent } from '../../../src/features/content/grammar.ts'
import { parseReadingContent } from '../../../src/features/content/reading.ts'
import { parseLocalizedText, pickLocalized } from '../../../src/features/content/localized.ts'
import type { ContentKind, ContentStatus } from '../../../src/features/content/types.ts'
import { isRecord } from '../../../src/lib/storage.ts'
import { toAdminApiError } from '../lib/apiError.ts'

export interface ContentRow {
  id: string
  kind: ContentKind
  slug: string
  draft: unknown
  status: ContentStatus
  reviewNote: string | null
  source: string
  sourceConfirmed: boolean
  authorId: string | null
  updatedBy: string | null
  createdAt: string
  /** Exactly as PostgREST returned it; never pass through `Date`. */
  updatedAt: string
}

export interface PublishedVersion {
  version: number
  data: unknown
  publishedAt: string
}

export interface Revision {
  version: number
  data: unknown
  publishedBy: string | null
  publishedAt: string
}

interface DbContentRow {
  id: string
  kind: ContentKind
  slug: string
  draft: unknown
  status: ContentStatus
  review_note: string | null
  source: string
  source_confirmed: boolean
  author_id: string | null
  updated_by: string | null
  created_at: string
  updated_at: string
}

interface DbPublished {
  version: number
  data: unknown
  published_at: string
}

interface DbRevision extends DbPublished {
  published_by: string | null
}

const STATUSES: ContentStatus[] = ['draft', 'in_review', 'changes_requested', 'published', 'archived']

function toContentRow(row: DbContentRow): ContentRow {
  return {
    id: row.id,
    kind: row.kind,
    slug: row.slug,
    draft: row.draft,
    status: row.status,
    reviewNote: row.review_note,
    source: row.source,
    sourceConfirmed: row.source_confirmed,
    authorId: row.author_id,
    updatedBy: row.updated_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

async function rpcRow(client: SupabaseClient, name: string, args: Record<string, unknown>): Promise<ContentRow> {
  try {
    const { data, error } = await client.rpc(name, args)
    if (error) throw error
    return toContentRow(data as DbContentRow)
  } catch (error) {
    throw toAdminApiError(error)
  }
}

export async function listContent(
  client: SupabaseClient,
  filter: { kind?: ContentKind; status?: ContentStatus },
): Promise<ContentRow[]> {
  try {
    let query = client.from('content').select('*')
    if (filter.kind) query = query.eq('kind', filter.kind)
    if (filter.status) query = query.eq('status', filter.status)
    const { data, error } = await query.order('updated_at', { ascending: false })
    if (error) throw error
    return ((data ?? []) as DbContentRow[]).map(toContentRow)
  } catch (error) {
    throw toAdminApiError(error)
  }
}

export async function getContent(
  client: SupabaseClient,
  id: string,
): Promise<{ row: ContentRow; published: PublishedVersion | null; revisions: Revision[] } | null> {
  try {
    const content = await client.from('content').select('*').eq('id', id).maybeSingle()
    if (content.error) throw content.error
    if (!content.data) return null
    const published = await client.from('content_published').select('*').eq('content_id', id).maybeSingle()
    if (published.error) throw published.error
    const revisions = await client
      .from('content_revisions')
      .select('*')
      .eq('content_id', id)
      .order('version', { ascending: false })
    if (revisions.error) throw revisions.error
    const pub = published.data as DbPublished | null
    return {
      row: toContentRow(content.data as DbContentRow),
      published: pub ? { version: pub.version, data: pub.data, publishedAt: pub.published_at } : null,
      revisions: ((revisions.data ?? []) as DbRevision[]).map((r) => ({
        version: r.version,
        data: r.data,
        publishedBy: r.published_by,
        publishedAt: r.published_at,
      })),
    }
  } catch (error) {
    throw toAdminApiError(error)
  }
}

/** Just the kind of a content row, to pick its editor; `null` if there is no such row. */
export async function getContentKind(client: SupabaseClient, id: string): Promise<ContentKind | null> {
  try {
    const { data, error } = await client.from('content').select('kind').eq('id', id).maybeSingle()
    if (error) throw error
    return data ? (data as { kind: ContentKind }).kind : null
  } catch (error) {
    throw toAdminApiError(error)
  }
}

export async function countContentByStatus(client: SupabaseClient): Promise<Record<ContentStatus, number>> {
  try {
    const { data, error } = await client.from('content').select('status')
    if (error) throw error
    const counts = Object.fromEntries(STATUSES.map((status) => [status, 0])) as Record<ContentStatus, number>
    for (const { status } of (data ?? []) as { status: ContentStatus }[]) {
      if (status in counts) counts[status] += 1
    }
    return counts
  } catch (error) {
    throw toAdminApiError(error)
  }
}

export async function listStaffNames(client: SupabaseClient): Promise<Map<string, string>> {
  try {
    const { data, error } = await client.rpc('staff_names')
    if (error) throw error
    return new Map(((data ?? []) as { id: string; name: string }[]).map((s) => [s.id, s.name]))
  } catch (error) {
    throw toAdminApiError(error)
  }
}

export async function deleteContent(client: SupabaseClient, row: Pick<ContentRow, 'id' | 'updatedAt'>): Promise<void> {
  try {
    const { error } = await client.rpc('delete_content', { p_id: row.id, p_expected_updated_at: row.updatedAt })
    if (error) throw error
  } catch (error) {
    throw toAdminApiError(error)
  }
}

export function createContent(
  client: SupabaseClient,
  kind: ContentKind,
  slug: string,
  draft: unknown,
  source: string,
): Promise<ContentRow> {
  return rpcRow(client, 'create_content', { p_kind: kind, p_slug: slug, p_draft: draft, p_source: source })
}

export function saveContent(
  client: SupabaseClient,
  row: Pick<ContentRow, 'id' | 'updatedAt'>,
  draft: unknown,
  source: string,
  sourceConfirmed: boolean,
): Promise<ContentRow> {
  return rpcRow(client, 'save_content', {
    p_id: row.id,
    p_draft: draft,
    p_source: source,
    p_source_confirmed: sourceConfirmed,
    p_expected_updated_at: row.updatedAt,
  })
}

export function submitContent(client: SupabaseClient, row: Pick<ContentRow, 'id' | 'updatedAt'>): Promise<ContentRow> {
  return rpcRow(client, 'submit_content', { p_id: row.id, p_expected_updated_at: row.updatedAt })
}

export function requestChanges(client: SupabaseClient, id: string, note: string): Promise<ContentRow> {
  return rpcRow(client, 'request_changes', { p_id: id, p_note: note })
}

export function publishContent(client: SupabaseClient, row: Pick<ContentRow, 'id' | 'updatedAt'>): Promise<ContentRow> {
  return rpcRow(client, 'publish_content', { p_id: row.id, p_expected_updated_at: row.updatedAt })
}

export function unpublishContent(client: SupabaseClient, id: string): Promise<ContentRow> {
  return rpcRow(client, 'unpublish_content', { p_id: id })
}

export function restoreRevision(
  client: SupabaseClient,
  row: Pick<ContentRow, 'id' | 'updatedAt'>,
  version: number,
): Promise<ContentRow> {
  return rpcRow(client, 'restore_revision', { p_id: row.id, p_version: version, p_expected_updated_at: row.updatedAt })
}

const NO_TITLE = '(chưa có tiêu đề)'

/** The title the admin lists show: a topic set's name, or a grammar note's `{word} · {title}`. */
export function contentTitle(kind: ContentKind, draft: unknown): string {
  if (kind === 'topic_set' && isRecord(draft)) {
    const title = pickLocalized(parseLocalizedText(draft.name) ?? undefined, 'vi')
    if (title.trim() !== '') return title
  }
  if (kind === 'grammar') {
    const note = parseGrammarContent(draft)
    if (note) {
      const title = [note.word.trim(), pickLocalized(note.title, 'vi').trim()].filter((part) => part !== '').join(' · ')
      if (title !== '') return title
    }
  }
  if (kind === 'reading') {
    const reading = parseReadingContent(draft)
    if (reading) {
      const title = [
        reading.title.words.map((word) => word.text).join('').trim(),
        pickLocalized(reading.title.translation, 'vi').trim(),
      ]
        .filter((part) => part !== '')
        .join(' · ')
      if (title !== '') return title
    }
  }
  if (kind === 'course') {
    const title = parseCourseContent(draft)?.title.vi.trim()
    if (title) return title
  }
  return NO_TITLE
}
