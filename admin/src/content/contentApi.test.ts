import { describe, expect, it } from 'vitest'
import { AdminApiError } from '../lib/apiError.ts'
import { createFakeSupabase } from '../test/fakeSupabase.ts'
import {
  contentTitle,
  countContentByStatus,
  getContent,
  listContent,
  listStaffNames,
  publishContent,
  saveContent,
} from './contentApi.ts'

const UPDATED = '2026-12-08T10:00:00.123456+00:00'

const dbRow = {
  id: 'c1',
  kind: 'topic_set',
  slug: 'food',
  draft: { name: { vi: 'Đồ ăn' } },
  status: 'draft',
  review_note: null,
  source: 's',
  source_confirmed: true,
  author_id: 'u1',
  updated_by: null,
  created_at: '2026-12-07T10:00:00.000001+00:00',
  updated_at: UPDATED,
}

describe('content API', () => {
  it('saveContent sends the exact updatedAt string', async () => {
    const client = createFakeSupabase({ rpc: { save_content: () => ({ data: dbRow }) } })
    const row = await saveContent(client, { id: 'c1', updatedAt: UPDATED }, { a: 1 }, 'src', true)
    expect(client.calls[0]).toEqual({
      type: 'rpc',
      name: 'save_content',
      args: { p_id: 'c1', p_draft: { a: 1 }, p_source: 'src', p_source_confirmed: true, p_expected_updated_at: UPDATED },
    })
    expect(row.updatedAt).toBe(UPDATED)
    expect(row.reviewNote).toBeNull()
  })

  it('publishContent sends id and expected updatedAt', async () => {
    const client = createFakeSupabase({ rpc: { publish_content: () => ({ data: dbRow }) } })
    await publishContent(client, { id: 'c1', updatedAt: UPDATED })
    expect(client.calls[0]?.args).toEqual({ p_id: 'c1', p_expected_updated_at: UPDATED })
  })

  it('maps PT409 to a conflict error', async () => {
    const client = createFakeSupabase({
      rpc: { publish_content: () => ({ error: { code: 'PT409', message: 'conflict' } }) },
    })
    const error = await publishContent(client, { id: 'c1', updatedAt: UPDATED }).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(AdminApiError)
    expect((error as AdminApiError).kind).toBe('conflict')
  })

  it('listContent maps snake_case to ContentRow', async () => {
    const client = createFakeSupabase({
      tables: { content: [dbRow, { ...dbRow, id: 'c2', kind: 'reading' }] },
    })
    const rows = await listContent(client, { kind: 'topic_set' })
    expect(rows).toHaveLength(1)
    expect(rows[0]).toEqual({
      id: 'c1',
      kind: 'topic_set',
      slug: 'food',
      draft: { name: { vi: 'Đồ ăn' } },
      status: 'draft',
      reviewNote: null,
      source: 's',
      sourceConfirmed: true,
      authorId: 'u1',
      updatedBy: null,
      createdAt: '2026-12-07T10:00:00.000001+00:00',
      updatedAt: UPDATED,
    })
  })

  it('getContent returns row, published version and revisions; null when missing', async () => {
    const client = createFakeSupabase({
      tables: {
        content: [dbRow],
        content_published: [{ content_id: 'c1', version: 2, data: { x: 1 }, published_at: 'p' }],
        content_revisions: [
          { content_id: 'c1', version: 1, data: {}, published_by: 'u1', published_at: 'p1' },
          { content_id: 'c1', version: 2, data: {}, published_by: null, published_at: 'p2' },
        ],
      },
    })
    const result = await getContent(client, 'c1')
    expect(result?.row.slug).toBe('food')
    expect(result?.published).toEqual({ version: 2, data: { x: 1 }, publishedAt: 'p' })
    expect(result?.revisions.map((r) => r.version)).toEqual([2, 1])
    expect(await getContent(client, 'nope')).toBeNull()
  })

  it('countContentByStatus counts every status', async () => {
    const client = createFakeSupabase({
      tables: { content: [{ status: 'draft' }, { status: 'draft' }, { status: 'published' }] },
    })
    expect(await countContentByStatus(client)).toEqual({
      draft: 2,
      in_review: 0,
      changes_requested: 0,
      published: 1,
      archived: 0,
    })
  })

  it('listStaffNames builds an id to name map', async () => {
    const client = createFakeSupabase({
      rpc: { staff_names: () => ({ data: [{ id: 'u1', name: 'An' }] }) },
    })
    expect((await listStaffNames(client)).get('u1')).toBe('An')
  })
})

describe('contentTitle', () => {
  it('uses the Vietnamese name, falling back to English', () => {
    expect(contentTitle('topic_set', { name: { vi: 'Đồ ăn' } })).toBe('Đồ ăn')
    expect(contentTitle('topic_set', { name: { vi: '', en: 'Food' } })).toBe('Food')
  })

  it('falls back for unreadable data', () => {
    expect(contentTitle('topic_set', null)).toBe('(chưa có tiêu đề)')
    expect(contentTitle('topic_set', { name: 5 })).toBe('(chưa có tiêu đề)')
    expect(contentTitle('topic_set', { name: { vi: '' } })).toBe('(chưa có tiêu đề)')
  })
})

describe('contentTitle for grammar', () => {
  const note = { word: '了', pinyin: 'le', title: { vi: 'Trợ từ 了' }, pattern: '', explanation: { vi: '' }, examples: [] }

  it('shows the word and the Vietnamese title', () => {
    expect(contentTitle('grammar', note)).toBe('了 · Trợ từ 了')
    expect(contentTitle('grammar', { ...note, title: { vi: '', en: 'The particle 了' } })).toBe('了 · The particle 了')
  })

  it('falls back for unreadable data', () => {
    expect(contentTitle('grammar', null)).toBe('(chưa có tiêu đề)')
    expect(contentTitle('grammar', { word: 5 })).toBe('(chưa có tiêu đề)')
    expect(contentTitle('grammar', { ...note, word: '', title: { vi: '' } })).toBe('(chưa có tiêu đề)')
  })
})

describe('contentTitle for readings', () => {
  const reading = {
    title: { words: [{ text: '学习', pinyin: 'xué xí' }, { text: '。' }], translation: { vi: 'Học tập', en: 'Study' } },
    level: null,
    tags: [],
    paragraphs: [],
    questions: [],
    vocabulary: [],
  }

  it('joins the title words and their Vietnamese translation', () => {
    expect(contentTitle('reading', reading)).toBe('学习。 · Học tập')
    expect(contentTitle('reading', { ...reading, title: { ...reading.title, translation: { vi: '' } } })).toBe('学习。')
  })

  it('has a placeholder for a broken reading', () => {
    expect(contentTitle('reading', {})).toBe('(chưa có tiêu đề)')
    expect(contentTitle('reading', { ...reading, title: { words: [], translation: { vi: '' } } })).toBe('(chưa có tiêu đề)')
  })
})

describe('contentTitle for course', () => {
  it('shows the Vietnamese title', () => {
    expect(contentTitle('course', { title: { vi: 'HSK 1' }, description: { vi: '' }, level: null, chapters: [] })).toBe('HSK 1')
  })

  it('falls back when blank or unreadable', () => {
    expect(contentTitle('course', { title: { vi: ' ' }, chapters: [] })).toBe('(chưa có tiêu đề)')
    expect(contentTitle('course', null)).toBe('(chưa có tiêu đề)')
  })
})
