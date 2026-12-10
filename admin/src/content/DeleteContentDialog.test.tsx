import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider } from '../components/Toast.tsx'
import { createFakeSupabase, type FakeSupabaseOptions } from '../test/fakeSupabase.ts'
import { text } from '../text.ts'
import type { ContentRow } from './contentApi.ts'
import { DeleteContentDialog } from './DeleteContentDialog.tsx'

const row: ContentRow = {
  id: 'c1',
  kind: 'course',
  slug: 'khoa-thu',
  draft: {},
  status: 'draft',
  reviewNote: null,
  source: '',
  sourceConfirmed: false,
  authorId: 'me',
  updatedBy: 'me',
  createdAt: '2026-12-01T00:00:00.000001+00:00',
  updatedAt: '2026-12-05T10:00:00.123456+00:00',
}

function setup(rpc: FakeSupabaseOptions['rpc'] = { delete_content: () => ({ data: null }) }) {
  const client = createFakeSupabase({ rpc })
  const onDeleted = vi.fn()
  render(<ToastProvider><DeleteContentDialog client={client} row={row} open onClose={() => {}} onDeleted={onDeleted} /></ToastProvider>)
  return { client, onDeleted, input: screen.getByLabelText(text.deleteContent.typeSlug('khoa-thu')) }
}
const confirm = () => screen.getByRole('button', { name: text.deleteContent.confirm })

afterEach(() => localStorage.clear())

describe('DeleteContentDialog', () => {
  it('unlocks Xoá only when the slug is typed exactly', async () => {
    const user = userEvent.setup()
    const { input } = setup()
    expect(confirm()).toBeDisabled()
    expect(confirm()).toHaveAttribute('data-variant', 'danger')
    expect(screen.getByRole('button', { name: text.deleteContent.cancel })).toHaveAttribute('data-variant', 'secondary')
    await user.type(input, 'KHOA-THU')
    expect(confirm()).toBeDisabled()
    await user.clear(input)
    await user.type(input, 'khoa-thu ')
    expect(confirm()).toBeDisabled()
    await user.clear(input)
    await user.type(input, 'khoa-thu')
    expect(confirm()).toBeEnabled()
  })

  it('deletes, clears this content\'s import records only, and reports', async () => {
    const user = userEvent.setup()
    localStorage.setItem('vividhanzi-admin:pdf-import:c1:f.pdf:1:1', '{}')
    localStorage.setItem('vividhanzi-admin:pdf-import:c2:f.pdf:1:1', '{}')
    const { client, onDeleted, input } = setup()
    await user.type(input, 'khoa-thu')
    await user.click(confirm())
    await waitFor(() => expect(onDeleted).toHaveBeenCalled())
    expect(client.calls).toEqual([{ type: 'rpc', name: 'delete_content', args: { p_id: 'c1', p_expected_updated_at: row.updatedAt } }])
    expect(localStorage.getItem('vividhanzi-admin:pdf-import:c1:f.pdf:1:1')).toBeNull()
    expect(localStorage.getItem('vividhanzi-admin:pdf-import:c2:f.pdf:1:1')).toBe('{}')
  })

  it('shows the conflict and keeps everything on PT409', async () => {
    const user = userEvent.setup()
    localStorage.setItem('vividhanzi-admin:pdf-import:c1:f.pdf:1:1', '{}')
    const { onDeleted, input } = setup({ delete_content: () => ({ error: { code: 'PT409', message: 'conflict' } }) })
    await user.type(input, 'khoa-thu')
    await user.click(confirm())
    expect(await screen.findByRole('alert', { name: '' })).toHaveTextContent(text.deleteContent.conflict)
    expect(onDeleted).not.toHaveBeenCalled()
    expect(localStorage.getItem('vividhanzi-admin:pdf-import:c1:f.pdf:1:1')).toBe('{}')
  })

  it('starts locked and empty again after being closed', async () => {
    const user = userEvent.setup()
    function Host() {
      const [open, setOpen] = useState(true)
      return (
        <>
          <button onClick={() => setOpen(true)}>reopen</button>
          <DeleteContentDialog client={createFakeSupabase({})} row={row} open={open} onClose={() => setOpen(false)} onDeleted={() => {}} />
        </>
      )
    }
    render(<ToastProvider><Host /></ToastProvider>)
    await user.type(screen.getByLabelText(text.deleteContent.typeSlug('khoa-thu')), 'khoa-thu')
    expect(confirm()).toBeEnabled()
    await user.click(screen.getByRole('button', { name: text.deleteContent.cancel }))
    await user.click(screen.getByRole('button', { name: 'reopen' }))
    expect(screen.getByLabelText(text.deleteContent.typeSlug('khoa-thu'))).toHaveValue('')
    expect(confirm()).toBeDisabled()
  })

  it('locks Huỷ and ignores closing while the delete is in flight', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    const onDeleted = vi.fn()
    let finish = () => {}
    const pending = new Promise<{ data: null }>((resolve) => (finish = () => resolve({ data: null })))
    const client = createFakeSupabase({})
    client.rpc = vi.fn(() => pending) as never
    render(<ToastProvider><DeleteContentDialog client={client} row={row} open onClose={onClose} onDeleted={onDeleted} /></ToastProvider>)
    await user.type(screen.getByLabelText(text.deleteContent.typeSlug('khoa-thu')), 'khoa-thu')
    await user.click(confirm())
    expect(screen.getByRole('button', { name: text.deleteContent.cancel })).toBeDisabled()
    expect(confirm()).toBeDisabled()
    await user.keyboard('{Escape}')
    expect(onClose).not.toHaveBeenCalled()
    finish()
    await waitFor(() => expect(onDeleted).toHaveBeenCalled())
  })
})
