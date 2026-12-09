import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { primaryButtons } from '../test/primaryButtons.ts'
import { createFakeSupabase, type FakeSupabaseOptions } from '../test/fakeSupabase.ts'
import { renderAdmin } from '../test/renderAdmin.tsx'
import { text } from '../text.ts'

const base = {
  kind: 'topic_set',
  review_note: null,
  source: '',
  source_confirmed: false,
  updated_by: null,
  created_at: '2026-12-01T00:00:00.000001+00:00',
}
const content = [
  { ...base, id: 'c1', slug: 'food', draft: { name: { vi: 'Đồ ăn' } }, status: 'draft', author_id: 'u1', updated_at: '2026-12-05T10:00:00.5+00:00' },
  { ...base, id: 'c2', slug: 'x', draft: {}, status: 'in_review', author_id: 'gone', updated_at: '2026-12-06T10:00:00.5+00:00' },
]

function setup(role: 'admin' | 'teacher' = 'teacher', options: FakeSupabaseOptions = {}, path = '/content') {
  const fake = createFakeSupabase({
    session: { userId: 'me', email: 'me@example.com' },
    role,
    tables: { content },
    rpc: { staff_names: () => ({ data: [{ id: 'u1', name: 'Cô Lan' }] }) },
    ...options,
  })
  renderAdmin(path, fake)
  return fake
}

describe('ContentListPage', () => {
  it('lists title, status, author, and a dash for unknown authors', async () => {
    setup()
    const link = await screen.findByRole('link', { name: 'Đồ ăn' })
    expect(link).toHaveAttribute('href', '/content/c1')
    const row = link.closest('tr')!
    expect(within(row).getByText(text.statusNames.draft)).toBeInTheDocument()
    expect(within(row).getByText('Cô Lan')).toBeInTheDocument()
    expect(within(row).getByText(text.kindNames.topic_set)).toBeInTheDocument()
    const other = screen.getByText(text.statusNames.in_review, { selector: 'span' }).closest('tr')!
    expect(within(other).getByText('—')).toBeInTheDocument()
  })

  it('creates content from the "Tạo mới" menu', async () => {
    const user = userEvent.setup()
    setup()
    const button = await screen.findByRole('button', { name: text.createNew })
    expect(screen.queryByRole('link', { name: text.newTopicSet })).not.toBeInTheDocument()
    await user.click(button)
    expect(button).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('link', { name: 'Khoá học mới' })).toHaveAttribute('href', '/content/new?kind=course')
    expect(screen.getByRole('link', { name: text.newTopicSet })).toHaveAttribute('href', '/content/new?kind=topic_set')
    expect(screen.getByRole('link', { name: 'Tạo ghi chú ngữ pháp mới' })).toHaveAttribute('href', '/content/new?kind=grammar')
    expect(screen.getByRole('link', { name: 'Tạo bài đọc mới' })).toHaveAttribute('href', '/content/new?kind=reading')
  })

  it('closes the menu with Escape and returns focus', async () => {
    const user = userEvent.setup()
    setup()
    const button = await screen.findByRole('button', { name: text.createNew })
    await user.click(button)
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('link', { name: text.newTopicSet })).not.toBeInTheDocument()
    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(button).toHaveFocus()
  })

  it('closes the menu on an outside click', async () => {
    const user = userEvent.setup()
    setup()
    await user.click(await screen.findByRole('button', { name: text.createNew }))
    await user.click(screen.getByRole('heading', { name: text.navContent }))
    expect(screen.queryByRole('link', { name: text.newTopicSet })).not.toBeInTheDocument()
  })

  it('closes the menu after following one of its links', async () => {
    const user = userEvent.setup()
    setup()
    await user.click(await screen.findByRole('button', { name: text.createNew }))
    await user.click(screen.getByRole('link', { name: 'Khoá học mới' }))
    expect(await screen.findByRole('heading', { name: 'Khoá học mới' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: text.newTopicSet })).not.toBeInTheDocument()
  })

  it('shows the slug, an open button, and one primary button', async () => {
    setup()
    const row = (await screen.findByRole('link', { name: 'Đồ ăn' })).closest('tr')!
    expect(within(row).getByText('food')).toBeInTheDocument()
    expect(within(row).getByRole('link', { name: text.openContent('Đồ ăn') })).toHaveAttribute('href', '/content/c1')
    expect(primaryButtons()).toHaveLength(1)
  })

  it('shows teachers the Nội dung nav item', async () => {
    setup()
    expect(await screen.findByRole('link', { name: text.navContent })).toBeInTheDocument()
  })

  it('filters by ?status=', async () => {
    setup('teacher', {}, '/content?status=in_review')
    await screen.findByRole('table')
    expect(screen.queryByRole('link', { name: 'Đồ ăn' })).not.toBeInTheDocument()
    expect(screen.getAllByRole('row')).toHaveLength(2)
  })

  it('keeps one primary button when the list fails to load', async () => {
    setup('teacher', { tableErrors: { content: { code: 'XX000', message: 'down' } } })
    expect(await screen.findByRole('button', { name: text.retry })).toBeInTheDocument()
    expect(primaryButtons()).toHaveLength(1)
  })

  it('shows the empty message', async () => {
    setup('teacher', { tables: { content: [] } })
    expect(await screen.findByText(text.contentEmpty)).toBeInTheDocument()
  })

  it('says it is loading until the list arrives', async () => {
    const fake = setup()
    // Hold the staff names, so the list stays loading until released
    let release = () => {}
    const gate = new Promise<void>((resolve) => (release = resolve))
    const rpc = fake.rpc.bind(fake)
    fake.rpc = (async (...args: Parameters<typeof rpc>) => {
      await gate
      return rpc(...args)
    }) as unknown as typeof fake.rpc
    await screen.findByRole('heading', { name: text.navContent })
    expect(screen.getByRole('status')).toHaveTextContent('Đang tải…')
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    release()
    await screen.findByRole('link', { name: 'Đồ ăn' })
    expect(screen.queryByText('Đang tải…')).not.toBeInTheDocument()
  })

  it('searches titles and slugs, ignoring case and Vietnamese accents', async () => {
    const user = userEvent.setup()
    setup()
    await screen.findByRole('link', { name: 'Đồ ăn' })
    const search = screen.getByRole('searchbox', { name: 'Tìm theo tiêu đề hoặc slug' })

    await user.type(search, 'do AN')
    expect(screen.getByRole('link', { name: 'Đồ ăn' })).toBeInTheDocument()
    expect(screen.getAllByRole('row')).toHaveLength(2)

    await user.clear(search)
    await user.type(search, 'x')
    expect(screen.queryByRole('link', { name: 'Đồ ăn' })).not.toBeInTheDocument()
    expect(screen.getAllByRole('row')).toHaveLength(2)

    await user.type(search, 'yz')
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.getByText('Không có nội dung nào khớp.')).toBeInTheDocument()
  })

  it('filters by author and keeps the choice in the address', async () => {
    const user = userEvent.setup()
    setup()
    await screen.findByRole('link', { name: 'Đồ ăn' })
    expect(screen.getAllByRole('row')).toHaveLength(3)

    const author = screen.getByRole('combobox', { name: 'Người tạo' })
    await user.selectOptions(author, 'Cô Lan')
    expect(screen.getAllByRole('row')).toHaveLength(2)
    expect(screen.getByRole('link', { name: 'Đồ ăn' })).toBeInTheDocument()
    // Status links keep the author filter
    expect(screen.getByRole('link', { name: text.statusNames.draft })).toHaveAttribute('href', '/content?status=draft&author=u1')

    await user.selectOptions(author, 'Tất cả')
    expect(screen.getAllByRole('row')).toHaveLength(3)
  })

  it('reads the author filter from ?author=', async () => {
    setup('teacher', {}, '/content?author=u1')
    await screen.findByRole('link', { name: 'Đồ ăn' })
    expect(screen.getAllByRole('row')).toHaveLength(2)
    expect(screen.getByRole('combobox', { name: 'Người tạo' })).toHaveValue('u1')
  })

  it('shows a retryable error', async () => {
    const tableErrors = { content: { code: 'XX000', message: 'boom' } } as Record<string, { code: string; message: string }>
    setup('teacher', { tableErrors })
    expect(await screen.findByText(text.contentLoadError)).toBeInTheDocument()
    delete tableErrors.content
    await userEvent.click(screen.getByRole('button', { name: text.retry }))
    expect(await screen.findByRole('link', { name: 'Đồ ăn' })).toBeInTheDocument()
  })
})
