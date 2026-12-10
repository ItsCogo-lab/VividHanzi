import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { createFakeSupabase } from '../test/fakeSupabase.ts'
import { renderAdmin } from '../test/renderAdmin.tsx'

const row = (id: string, kind: string, slug: string, draft: unknown) => ({
  id,
  kind,
  slug,
  draft,
  status: 'draft',
  review_note: null,
  source: '',
  source_confirmed: false,
  author_id: 'me',
  updated_by: 'me',
  created_at: '2026-12-01T00:00:00.000001+00:00',
  updated_at: '2026-12-05T10:00:00.123456+00:00',
})

function setup(path: string) {
  renderAdmin(
    path,
    createFakeSupabase({
      session: { userId: 'me', email: 'me@example.com' },
      role: 'teacher',
      tables: {
        content: [
          row('c1', 'topic_set', 'food', { name: { vi: 'Đồ ăn' }, description: { vi: '' }, icon: '', itemIds: [], meanings: {} }),
          row('g1', 'grammar', 'le', { word: '了', pinyin: 'le', title: { vi: 'Trợ từ 了' }, pattern: '', explanation: { vi: '' }, examples: [] }),
          row('r1', 'reading', 'story', { title: { words: [], translation: { vi: '' } }, paragraphs: [] }),
          row('k1', 'course', 'hsk1', { title: { vi: 'Khoá một' }, description: { vi: '' }, level: null, chapters: [] }),
        ],
        content_published: [],
        content_revisions: [],
      },
    }),
    // No example sentence files: the grammar editor's Tatoeba list stays empty
    { fetchFn: async () => new Response('', { status: 404 }) },
  )
}

describe('ContentEditorRoute', () => {
  it('opens the topic set editor for a topic set', async () => {
    setup('/content/c1')
    expect(await screen.findByLabelText('Tên (tiếng Việt)')).toHaveValue('Đồ ăn')
    expect(screen.queryByLabelText('Từ')).not.toBeInTheDocument()
  })

  it('opens the grammar editor for a grammar note', async () => {
    setup('/content/g1')
    expect(await screen.findByLabelText('Từ')).toHaveValue('了')
    expect(screen.queryByLabelText('Tên (tiếng Việt)')).not.toBeInTheDocument()
  })

  it('says when the content does not exist', async () => {
    setup('/content/missing')
    expect(await screen.findByText('Không tìm thấy nội dung.')).toBeInTheDocument()
  })

  it('opens the reading editor for a reading', async () => {
    setup('/content/r1')
    expect(await screen.findByLabelText('Văn bản tiếng Trung')).toBeInTheDocument()
  })

  it('opens the course editor for a course', async () => {
    setup('/content/k1')
    expect(await screen.findByLabelText('Tên khoá học (tiếng Việt)')).toHaveValue('Khoá một')
  })

  it('creates a reading from /content/new?kind=reading, not a topic set', async () => {
    setup('/content/new?kind=reading')
    expect(await screen.findByText('Bài đọc mới')).toBeInTheDocument()
    expect(screen.getByLabelText('Slug')).toBeInTheDocument()
    expect(screen.queryByText('Bộ chủ đề mới')).not.toBeInTheDocument()
  })

  it('creates topic sets and grammar notes from /content/new', async () => {
    setup('/content/new?kind=grammar')
    expect(await screen.findByText('Ghi chú ngữ pháp mới')).toBeInTheDocument()
    expect(screen.getByLabelText('Slug')).toBeInTheDocument()
  })

  it('creates a course from /content/new?kind=course', async () => {
    setup('/content/new?kind=course')
    expect(await screen.findByRole('heading', { name: 'Khoá học mới' })).toBeInTheDocument()
  })

  it('creates a topic set when no kind is given', async () => {
    setup('/content/new')
    expect(await screen.findByLabelText('Slug')).toBeInTheDocument()
    expect(screen.queryByText('Ghi chú ngữ pháp mới')).not.toBeInTheDocument()
  })
})
