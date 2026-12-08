import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { createFakeSupabase, type FakeCall, type FakeSupabaseOptions } from '../../test/fakeSupabase.ts'
import { renderAdmin } from '../../test/renderAdmin.tsx'

const LOADED_AT = '2026-12-05T10:00:00.123456+00:00'
const SAVED_AT = '2026-12-05T10:05:00.654321+00:00'

const emptyDraft = {
  title: { words: [], translation: { vi: '' } },
  level: null,
  tags: [],
  paragraphs: [],
  questions: [],
  vocabulary: [],
}

const baseRow = {
  id: 'r1',
  kind: 'reading',
  slug: 'ni-qu-nar',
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

function setup(path: string, { row = baseRow, rpc = {} }: { row?: Row; rpc?: FakeSupabaseOptions['rpc'] } = {}) {
  const fake = createFakeSupabase({
    session: { userId: 'me', email: 'me@example.com' },
    role: 'teacher',
    tables: { content: [row], content_published: [], content_revisions: [] },
    rpc: {
      create_content: () => ({ data: baseRow }),
      save_content: (args) => ({
        data: { ...row, draft: (args as { p_draft: unknown }).p_draft, status: 'draft', updated_at: SAVED_AT },
      }),
      submit_content: () => ({ data: { ...row, status: 'in_review' } }),
      ...rpc,
    },
  })
  renderAdmin(path, fake)
  return { fake }
}

const rpcCalls = (calls: FakeCall[], name: string) => calls.filter((c) => c.type === 'rpc' && c.name === name)
const saveArgs = (fake: { calls: FakeCall[] }, index = 0) =>
  rpcCalls(fake.calls, 'save_content')[index]!.args as Record<string, unknown>

type Word = { text: string; pinyin?: string }
type Draft = {
  level: number | null
  tags: string[]
  title: { words: Word[] }
  paragraphs: { speaker?: { words: Word[] }; sentences: { words: Word[] }[] }[]
}

async function makeDraft(user: ReturnType<typeof userEvent.setup>) {
  await user.type(await screen.findByLabelText('Tiêu đề tiếng Trung'), '去银行')
  await user.type(screen.getByLabelText('Văn bản tiếng Trung'), '小王：你去哪儿？{Enter}我去银行。')
  await user.click(screen.getByRole('button', { name: 'Tạo bản nháp' }))
}

describe('NewReadingPage', () => {
  it('creates a reading draft with a slug and opens it', async () => {
    const user = userEvent.setup()
    const { fake } = setup('/content/new?kind=reading')
    await user.type(await screen.findByLabelText('Slug'), 'ni-qu-nar')
    await user.click(screen.getByRole('button', { name: 'Tạo bản nháp' }))
    await waitFor(() => expect(rpcCalls(fake.calls, 'create_content')).toHaveLength(1))
    expect(rpcCalls(fake.calls, 'create_content')[0]!.args).toMatchObject({ p_kind: 'reading', p_slug: 'ni-qu-nar' })
    expect(await screen.findByLabelText('Văn bản tiếng Trung')).toBeInTheDocument()
  })
})

describe('ReadingEditorPage', () => {
  it('does not open a malformed draft as an empty reading', async () => {
    setup('/content/r1', { row: { ...baseRow, draft: { title: 5 } } })
    expect(await screen.findByText(/^Bản nháp không đọc được/)).toBeInTheDocument()
    expect(screen.queryByLabelText('Văn bản tiếng Trung')).not.toBeInTheDocument()
  })

  it('drafts a reading from pasted text, previews it and saves it', async () => {
    const user = userEvent.setup()
    const { fake } = setup('/content/r1')
    await makeDraft(user)
    expect((await screen.findAllByText('yín háng')).length).toBeGreaterThan(1)

    await user.click(screen.getByRole('button', { name: 'Lưu nháp' }))
    await waitFor(() => expect(rpcCalls(fake.calls, 'save_content')).toHaveLength(1))
    const args = saveArgs(fake)
    expect(args.p_expected_updated_at).toBe(LOADED_AT)
    const draft = args.p_draft as Draft
    expect(draft.paragraphs[0]!.speaker!.words.map((w) => w.text).join('')).toBe('小王')
    expect(draft.paragraphs[1]!.sentences[0]!.words).toContainEqual({ text: '银行', pinyin: 'yín háng' })
  })

  it('asks before replacing the paragraphs of a reading that has some', async () => {
    const user = userEvent.setup()
    setup('/content/r1')
    await makeDraft(user)
    await screen.findAllByText('yín háng')

    const title = screen.getByLabelText('Tiêu đề tiếng Trung')
    await user.clear(title)
    await user.type(title, '去学校')
    const body = screen.getByLabelText('Văn bản tiếng Trung')
    await user.clear(body)
    await user.type(body, '我去学校。')
    await user.click(screen.getByRole('button', { name: 'Tạo bản nháp' }))
    expect(await screen.findByText('Thay toàn bộ 2 đoạn hiện có?')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Huỷ' }))
    expect(screen.queryByText('Thay toàn bộ 2 đoạn hiện có?')).not.toBeInTheDocument()
    expect(screen.getAllByText('yín háng').length).toBeGreaterThan(1)
    expect(screen.queryByText('xué xiào')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Tạo bản nháp' }))
    await user.click(await screen.findByRole('button', { name: 'Thay' }))
    await waitFor(() => expect(screen.queryByText('yín háng')).not.toBeInTheDocument())
    expect(screen.getAllByText('xué xiào').length).toBeGreaterThan(1)
  })

  it('blocks submitting while a sentence has no Vietnamese translation', async () => {
    const user = userEvent.setup()
    setup('/content/r1')
    await makeDraft(user)
    expect(await screen.findByText('Đoạn 1 câu 1 thiếu bản dịch tiếng Việt')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Gửi duyệt' })).toBeDisabled()
  })

  it('saves the level and normalised tags', async () => {
    const user = userEvent.setup()
    const { fake } = setup('/content/r1')
    await user.selectOptions(await screen.findByLabelText('Cấp HSK'), 'HSK 2')
    await user.type(screen.getByLabelText('Tag (cách nhau bằng dấu phẩy)'), 'Du lịch, du lịch , ')
    await user.click(screen.getByRole('button', { name: 'Lưu nháp' }))
    await waitFor(() => expect(rpcCalls(fake.calls, 'save_content')).toHaveLength(1))
    expect(saveArgs(fake).p_draft).toMatchObject({ level: 2, tags: ['du lịch'] })
  })

  it('reports a conflict and reloads, showing the loading state and dropping unsaved changes', async () => {
    const user = userEvent.setup()
    const { fake } = setup('/content/r1', {
      row: { ...baseRow, draft: { ...emptyDraft, title: { words: [], translation: { vi: 'Đi ngân hàng' } } } },
      rpc: { save_content: () => ({ error: { code: 'PT409', message: 'conflict' } }) },
    })
    const title = await screen.findByLabelText('Bản dịch tiêu đề (tiếng Việt)')
    expect(title).toHaveValue('Đi ngân hàng')
    await user.clear(title)
    await user.type(title, 'Bản sửa chưa lưu')
    await user.click(screen.getByRole('button', { name: 'Lưu nháp' }))
    await screen.findByText('Nội dung vừa được người khác sửa. Tải lại để tiếp tục.')

    // Hold the reload's read of the row until released
    let release = () => {}
    const gate = new Promise<void>((resolve) => (release = resolve))
    const from = fake.from.bind(fake)
    fake.from = ((table: string) => {
      const query = from(table)
      if (table !== 'content') return query
      return {
        select: () => ({
          eq: (column: string, value: unknown) => {
            const filtered = query.select('*').eq(column, value)
            return { maybeSingle: async () => (await gate, filtered.maybeSingle()) }
          },
        }),
      }
    }) as typeof fake.from

    await user.click(screen.getByRole('button', { name: 'Tải lại' }))
    expect(screen.getByRole('status')).toHaveTextContent('Đang tải…')
    expect(screen.queryByLabelText('Bản dịch tiêu đề (tiếng Việt)')).not.toBeInTheDocument()
    release()
    expect(await screen.findByLabelText('Bản dịch tiêu đề (tiếng Việt)')).toHaveValue('Đi ngân hàng')
  })
})
