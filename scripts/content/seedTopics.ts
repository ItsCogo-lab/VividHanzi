/**
 * Seeds the built-in topic sets into the content tables: `npm run content:seed`.
 *
 * Run it once, after the first admin exists. Safe to run again: a set whose
 * (topic_set, slug) is already there is skipped, nothing is overwritten.
 *
 * Needs SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and ADMIN_EMAIL in the
 * environment. The service role key bypasses RLS: keep it out of the repo.
 */
import { topicDefinitions } from '../../src/data/topics.ts'
import { buildTopicSeedRows } from './seedRows.ts'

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

for (const row of buildTopicSeedRows(topicDefinitions, adminId)) {
  const slug = row.content.slug
  if (firstId(await request(`content?kind=eq.topic_set&slug=eq.${encodeURIComponent(slug)}&select=id`))) {
    console.log(`skip ${slug}`)
    continue
  }
  const contentId = firstId(await post('content', row.content))
  if (!contentId) throw new Error(`content insert for ${slug} returned no id`)
  const publishedAt = new Date().toISOString()
  await post('content_published', { content_id: contentId, ...row.published, published_at: publishedAt })
  await post('content_revisions', { content_id: contentId, ...row.revision, published_at: publishedAt })
  console.log(`added ${slug}`)
}
