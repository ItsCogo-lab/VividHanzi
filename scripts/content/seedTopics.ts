/**
 * Seeds the built-in topic sets and grammar notes into the content tables: `npm run content:seed`.
 *
 * Run it once, after the first admin exists. Safe to run again: an item whose
 * (kind, slug) is already there is skipped, nothing is overwritten. A
 * half-finished item (e.g. from an interrupted run) is repaired rather than
 * skipped.
 *
 * Needs SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and ADMIN_EMAIL in the
 * environment. The service role key bypasses RLS: keep it out of the repo.
 */
import { grammarPoints } from '../../src/data/grammar.ts'
import { topicDefinitions } from '../../src/data/topics.ts'
import { buildGrammarSeedRows, buildTopicSeedRows, planSeedAction, type SeedRows } from './seedRows.ts'

const url = process.env.SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
const email = process.env.ADMIN_EMAIL
if (!url || !key || !email) {
  console.error('Set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and ADMIN_EMAIL.')
  process.exit(1)
}

const base = `${url.replace(/\/$/, '')}/rest/v1`
const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }

async function request(path: string, init: RequestInit = {}): Promise<unknown> {
  const response = await fetch(`${base}/${path}`, { ...init, headers: { ...headers, ...init.headers } })
  if (!response.ok) throw new Error(`${init.method ?? 'GET'} ${path.split('?')[0]} failed: ${response.status} ${await response.text()}`)
  return response.status === 204 ? null : response.json()
}

function firstId(rows: unknown): string | undefined {
  const row = Array.isArray(rows) ? (rows[0] as { id?: unknown } | undefined) : undefined
  return typeof row?.id === 'string' ? row.id : undefined
}

const adminId = firstId(await request(`profiles?email=eq.${encodeURIComponent(email)}&select=id`))
if (!adminId) {
  console.error(`No profile with email ${email}. Sign in once with that account and make it an admin first.`)
  process.exit(1)
}

const post = (table: string, body: object) =>
  request(table, { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(body) })

const exists = async (path: string) => {
  const rows = await request(path)
  return Array.isArray(rows) && rows.length > 0
}

const allRows: SeedRows<string, unknown>[] = [
  ...buildTopicSeedRows(topicDefinitions, adminId),
  ...buildGrammarSeedRows(grammarPoints, adminId),
]

for (const row of allRows) {
  const slug = row.content.slug
  const label = `${row.content.kind} ${slug}`
  const found = (await request(`content?kind=eq.${row.content.kind}&slug=eq.${encodeURIComponent(slug)}&select=id,source,draft`)) as
    | { id: string; source: string; draft: unknown }[]
    | null
  const current = found?.[0]
  const action = planSeedAction(
    current
      ? {
          source: current.source,
          hasPublished: await exists(`content_published?content_id=eq.${current.id}&select=content_id`),
          hasRevision: await exists(`content_revisions?content_id=eq.${current.id}&version=eq.1&select=id`),
        }
      : null,
  )
  if (action === 'skip') {
    console.log(`skip ${label}`)
    continue
  }
  const publishedAt = new Date().toISOString()
  let contentId: string
  let data: unknown = row.content.draft
  if (current) {
    // Repair: complete the missing rows from the stored draft; never update or delete.
    contentId = current.id
    data = current.draft
  } else {
    const created = firstId(await post('content', row.content))
    if (!created) throw new Error(`content insert for ${slug} returned no id`)
    contentId = created
  }
  if (!current || !(await exists(`content_published?content_id=eq.${contentId}&select=content_id`))) {
    await post('content_published', { content_id: contentId, ...row.published, data, published_at: publishedAt })
  }
  if (!current || !(await exists(`content_revisions?content_id=eq.${contentId}&version=eq.1&select=id`))) {
    await post('content_revisions', { content_id: contentId, ...row.revision, data, published_at: publishedAt })
  }
  console.log(`${action === 'repair' ? 'repaired' : 'added'} ${label}`)
}
