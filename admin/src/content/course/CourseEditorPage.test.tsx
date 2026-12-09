import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { createFakeSupabase, type FakeCall, type FakeSupabaseOptions } from '../../test/fakeSupabase.ts'
import { text } from '../../text.ts'
import { renderAdmin } from '../../test/renderAdmin.tsx'

const LOADED_AT = '2026-12-05T10:00:00.123456+00:00'
const SAVED_AT = '2026-12-05T10:05:00.654321+00:00'

const lesson = (id: string, vi: string) => ({
  id,
  title: { vi },
  words: [],
  grammar: [],
  sentences: [],
  dialogue: null,
  questions: [],
})
const emptyDraft = { title: { vi: '' }, description: { vi: '' }, level: null, chapters: [] }
const liveDraft = {
  title: { vi: 'Khoá một' },
  description: { vi: '' },
  level: 1,
  chapters: [{ id: 'ch1', title: { vi: 'Chương A' }, lessons: [lesson('l1', 'Bài đã xuất bản'), lesson('l2', 'Bài mới')] }],
}

const baseRow = {
  id: 'c1',
  kind: 'course',
  slug: 'hsk1',
  draft: emptyDraft as Record<string, unknown>,
  status: 'draft',
  review_note: null as string | null,
  source: '',
  source_confirmed: false,
  author_id: 'me',
  updated_by: 'me',
  created_at: '2026-12-01T00:00:00.000001+00:00',
  updated_at: LOADED_AT,
}
type Row = typeof baseRow

function setup(
  path: string,
  { row = baseRow, rpc = {}, published = [] }: { row?: Row; rpc?: FakeSupabaseOptions['rpc']; published?: unknown[] } = {},
) {
  const fake = createFakeSupabase({
    session: { userId: 'me', email: 'me@example.com' },
    role: 'teacher',
    tables: { content: [row], content_published: published as never[], content_revisions: [] },
    rpc: {
      create_content: () => ({ data: baseRow }),
      save_content: (args) => ({
        data: { ...row, draft: (args as { p_draft: unknown }).p_draft, status: 'draft', updated_at: SAVED_AT },
      }),
      ...rpc,
    },
  })
  renderAdmin(path, fake)
  return { fake }
}
const rpcCalls = (calls: FakeCall[], name: string) => calls.filter((c) => c.type === 'rpc' && c.name === name)

describe('NewCoursePage', () => {
  it('goes back to the list of its own kind', async () => {
    setup('/content/c1')
    const links = await screen.findAllByRole('link', { name: text.topicSet.back })
    for (const link of links) expect(link).toHaveAttribute('href', '/courses')
  })

  it('creates a course draft with a slug and opens the editor', async () => {
    const user = userEvent.setup()
    const { fake } = setup('/content/new?kind=course')
    await user.type(await screen.findByLabelText('Slug'), 'hsk1')
    await user.click(screen.getByRole('button', { name: 'Tạo bản nháp' }))
    await waitFor(() => expect(rpcCalls(fake.calls, 'create_content')).toHaveLength(1))
    expect(rpcCalls(fake.calls, 'create_content')[0]!.args).toMatchObject({ p_kind: 'course', p_slug: 'hsk1', p_draft: emptyDraft })
    expect(await screen.findByLabelText('Tên khoá học (tiếng Việt)')).toBeInTheDocument()
  })
})

describe('CourseEditorPage', () => {
  it('shows the course title in the header', async () => {
    setup('/content/c1', { row: { ...baseRow, draft: liveDraft } })
    expect(await screen.findByRole('heading', { level: 1, name: 'Khoá một' })).toBeInTheDocument()
  })

  it('adds a chapter and a lesson, and saves the draft', async () => {
    const user = userEvent.setup()
    const { fake } = setup('/content/c1')
    await user.type(await screen.findByLabelText('Tên khoá học (tiếng Việt)'), 'Khoá')
    await user.click(screen.getByRole('button', { name: 'Thêm chương' }))
    await user.type(screen.getByLabelText('Tên chương 1 (tiếng Việt)'), 'Chương')
    await user.click(screen.getByRole('button', { name: 'Thêm bài' }))
    await user.click(screen.getByRole('button', { name: '(chưa đặt tên)' }))
    await user.type(screen.getByLabelText('Tên bài (tiếng Việt)'), 'Bài')
    await user.click(screen.getByRole('button', { name: 'Lưu nháp' }))
    await waitFor(() => expect(rpcCalls(fake.calls, 'save_content')).toHaveLength(1))
    const draft = (rpcCalls(fake.calls, 'save_content')[0]!.args as { p_draft: typeof liveDraft }).p_draft
    expect(draft.title.vi).toBe('Khoá')
    expect(draft.chapters).toHaveLength(1)
    expect(draft.chapters[0]!.title.vi).toBe('Chương')
    expect(draft.chapters[0]!.lessons).toEqual([
      { id: expect.any(String), title: { vi: 'Bài' }, words: [], grammar: [], sentences: [], dialogue: null, questions: [] },
    ])
  })

  it('disables deleting a published lesson only', async () => {
    setup('/content/c1', {
      row: { ...baseRow, draft: liveDraft },
      published: [{ content_id: 'c1', version: 1, data: { ...liveDraft, chapters: [{ ...liveDraft.chapters[0], lessons: [lesson('l1', 'x')] }] }, published_at: LOADED_AT }],
    })
    expect(await screen.findByRole('button', { name: 'Xoá bài Bài đã xuất bản' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Xoá bài Bài mới' })).toBeEnabled()
  })

  it('reports a conflict and reloads', async () => {
    const user = userEvent.setup()
    setup('/content/c1', {
      row: { ...baseRow, draft: liveDraft },
      rpc: { save_content: () => ({ error: { code: 'PT409', message: 'conflict' } }) },
    })
    await user.type(await screen.findByLabelText('Tên khoá học (tiếng Việt)'), '!')
    await user.click(screen.getByRole('button', { name: 'Lưu nháp' }))
    expect(await screen.findByText('Nội dung vừa được người khác sửa. Tải lại để tiếp tục.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Tải lại' }))
    await waitFor(() => expect(screen.getByLabelText('Tên khoá học (tiếng Việt)')).toHaveValue('Khoá một'))
  })

  it('refuses to open a malformed draft', async () => {
    setup('/content/c1', { row: { ...baseRow, draft: { nonsense: true } } })
    expect(await screen.findByText('Không đọc được bản nháp khoá học này.')).toBeInTheDocument()
  })
})

describe('CourseEditorPage tree', () => {
  it('opens the editor of a newly added lesson', async () => {
    const user = userEvent.setup()
    setup('/content/c1', { row: { ...baseRow, draft: liveDraft } })
    await user.click(await screen.findByRole('button', { name: 'Thêm bài' }))
    expect(screen.getByLabelText('Tên bài (tiếng Việt)')).toHaveValue('')
  })

  it('disables the moves that go nowhere', async () => {
    const draft = { ...liveDraft, chapters: [...liveDraft.chapters, { id: 'ch2', title: { vi: 'Chương B' }, lessons: [lesson('l3', 'Bài ba')] }] }
    setup('/content/c1', { row: { ...baseRow, draft } })
    expect(await screen.findByRole('button', { name: 'Lên Chương A' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Xuống Chương A' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Xuống Chương B' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Lên Bài đã xuất bản' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Xuống Bài đã xuất bản' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Lên Bài ba' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Xuống Bài ba' })).toBeDisabled()
  })
})

describe('CourseEditorPage validation', () => {
  it('lists a word missing from the dictionary among the errors', async () => {
    const draft = {
      ...liveDraft,
      chapters: [{ ...liveDraft.chapters[0], lessons: [{ ...lesson('l1', 'Bài một'), words: ['word:zzz'] }] }],
    }
    setup('/content/c1', { row: { ...baseRow, draft } })
    expect(await screen.findByText(/"word:zzz" không có trong từ điển/)).toBeInTheDocument()
  })
})
