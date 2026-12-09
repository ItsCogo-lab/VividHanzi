import { primaryButtons } from '../test/primaryButtons.ts'
import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { createFakeSupabase } from '../test/fakeSupabase.ts'
import { renderAdmin } from '../test/renderAdmin.tsx'
import { text } from '../text.ts'

const row = (id: string, status: string, author: string) => ({
  id,
  kind: 'topic_set',
  slug: id,
  draft: {},
  status,
  review_note: null,
  source: '',
  source_confirmed: false,
  author_id: author,
  updated_by: null,
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-02T00:00:00Z',
})
const content = [
  row('a', 'in_review', 'x'),
  row('b', 'in_review', 'y'),
  row('c', 'changes_requested', 'me'),
  row('d', 'changes_requested', 'other'),
  row('e', 'published', 'x'),
]

const setup = (role: 'admin' | 'teacher') =>
  renderAdmin('/', createFakeSupabase({ session: { userId: 'me', email: 'me@example.com' }, role, tables: { content } }))

describe('DashboardPage', () => {
  it('shows admins the pending review count and status cards', async () => {
    setup('admin')
    expect(await screen.findByText('Có 2 nội dung chờ duyệt')).toBeInTheDocument()
    expect(within(screen.getByRole('main')).getByRole('link', { name: /Đã xuất bản/ })).toHaveAttribute('href', '/content?status=published')
    expect(within(screen.getByRole('main')).getByRole('link', { name: /Chờ duyệt/ })).toHaveTextContent('2')
  })

  it('shows the status cards as badges with no red button', async () => {
    setup('admin')
    expect(await screen.findByText('Có 2 nội dung chờ duyệt')).toBeInTheDocument()
    expect(within(screen.getByRole('main')).getByRole('link', { name: /Chờ duyệt/ }).querySelector('[data-status="in_review"]')).not.toBeNull()
    expect(primaryButtons()).toHaveLength(0)
  })

  it('keeps at most one primary button when loading fails', async () => {
    renderAdmin(
      '/',
      createFakeSupabase({
        session: { userId: 'me', email: 'me@example.com' },
        role: 'admin',
        tables: { content },
        tableErrors: { content: { code: 'XX000', message: 'down' } },
      }),
    )
    expect(await screen.findByRole('button', { name: text.retry })).toBeInTheDocument()
    expect(primaryButtons().length).toBeLessThanOrEqual(1)
  })

  it('shows teachers how many of their own items need changes', async () => {
    setup('teacher')
    expect(await screen.findByText('Có 1 nội dung của bạn cần sửa')).toBeInTheDocument()
    expect(screen.queryByText(/chờ duyệt$/)).not.toBeInTheDocument()
    expect(text.needsChanges(1)).toBe('Có 1 nội dung của bạn cần sửa')
  })
})
