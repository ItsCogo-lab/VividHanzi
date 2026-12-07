import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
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
    expect(screen.getByRole('link', { name: text.newTopicSet })).toHaveAttribute('href', '/content/new?kind=topic_set')
    expect(screen.getByRole('link', { name: 'Tạo ghi chú ngữ pháp mới' })).toHaveAttribute('href', '/content/new?kind=grammar')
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

  it('shows the empty message', async () => {
    setup('teacher', { tables: { content: [] } })
    expect(await screen.findByText(text.contentEmpty)).toBeInTheDocument()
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
