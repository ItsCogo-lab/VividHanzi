import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { createFakeSupabase, type FakeCall } from '../test/fakeSupabase.ts'
import { renderAdmin } from '../test/renderAdmin.tsx'
import { text } from '../text.ts'

const row = (id: string, kind: string, draft: unknown) => ({
  id,
  kind,
  slug: id,
  draft,
  status: 'in_review',
  review_note: null,
  source: 'x',
  source_confirmed: true,
  author_id: 'other',
  updated_by: null,
  created_at: '2026-12-01T00:00:00.000001+00:00',
  updated_at: `2026-12-05T10:00:00.${id.length}+00:00`,
})
const tableRows = [
  row('g1', 'grammar', { word: '把', pinyin: 'bǎ', title: { vi: 'Mẫu 把' } }),
  row('r2', 'course', { title: { vi: 'Bài đọc' }, chapters: [] }),
  row('g3', 'grammar', { word: '被', pinyin: 'bèi', title: { vi: 'Mẫu 被' } }),
]
const publishes = (calls: FakeCall[]) => calls.filter((c) => c.type === 'rpc' && c.name === 'publish_content')

function setup(publish: (a: unknown) => unknown = (a) => ({ data: { ...tableRows.find((r) => r.id === (a as { p_id: string }).p_id)!, status: 'published' } })) {
  const fake = createFakeSupabase({
    session: { userId: 'me', email: 'me@example.com' },
    role: 'admin',
    tables: { content: tableRows },
    rpc: { staff_names: () => ({ data: [] }), publish_content: publish as never },
  })
  renderAdmin('/review-queue', fake)
  return fake
}

const open = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(await screen.findByRole('button', { name: text.bulk.selectEvery }))
  await user.click(screen.getByRole('button', { name: text.bulk.publishButton(3) }))
  return within(screen.getByRole('dialog'))
}

describe('bulk publish from the review queue', () => {
  it('has a checkbox on every row of any kind', async () => {
    setup()
    await screen.findByRole('checkbox', { name: text.bulk.select('Bài đọc') })
    expect(screen.getAllByRole('checkbox')).toHaveLength(3)
  })

  it('publishes the selected rows in order with their updated_at', async () => {
    const user = userEvent.setup()
    const fake = setup()
    const dialog = await open(user)
    expect(dialog.getByText(text.bulk.publishWarning)).toBeInTheDocument()
    await user.click(dialog.getByRole('button', { name: text.bulk.publish }))
    expect(await dialog.findByText(text.bulk.publishSummary(3, 0))).toBeInTheDocument()
    expect(publishes(fake.calls).map((c) => c.args)).toEqual(tableRows.map((r) => ({ p_id: r.id, p_expected_updated_at: r.updated_at })))
    expect(within(screen.getByRole('status', { name: text.toast.successRegion })).getByText(text.bulk.publishSummary(3, 0))).toBeInTheDocument()
  })

  it('a conflict skips that row and goes on', async () => {
    const user = userEvent.setup()
    const fake = setup((a) => ((a as { p_id: string }).p_id === 'r2' ? { error: { code: 'PT409', message: 'conflict' } } : { data: tableRows[0] }))
    const dialog = await open(user)
    await user.click(dialog.getByRole('button', { name: text.bulk.publish }))
    expect(await dialog.findByText(text.bulk.publishSummary(2, 1))).toBeInTheDocument()
    expect(dialog.getByRole('link', { name: 'Bài đọc' })).toHaveAttribute('href', '/content/r2/review')
    expect(publishes(fake.calls)).toHaveLength(3)
  })

  it('a network error stops and counts the rest as not published', async () => {
    const user = userEvent.setup()
    const fake = setup(() => ({ error: { code: '', message: 'TypeError: Failed to fetch' } }))
    const dialog = await open(user)
    await user.click(dialog.getByRole('button', { name: text.bulk.publish }))
    expect(await dialog.findByText(text.bulk.publishSummary(0, 0))).toBeInTheDocument()
    expect(dialog.getByText(text.bulk.publishStopped(3))).toBeInTheDocument()
    expect(publishes(fake.calls)).toHaveLength(1)
  })
})
