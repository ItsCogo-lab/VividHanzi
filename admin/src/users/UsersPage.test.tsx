import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { createFakeSupabase, type FakeSupabaseOptions } from '../test/fakeSupabase.ts'
import { renderAdmin } from '../test/renderAdmin.tsx'
import { text } from '../text.ts'

const rows = [
  {
    id: 'me',
    email: 'me@example.com',
    display_name: 'Me',
    role: 'admin',
    created_at: '2026-01-02T00:00:00Z',
    last_synced_at: '2026-02-03T00:00:00Z',
    banned_until: null,
  },
  {
    id: 'other',
    email: 'other@example.com',
    display_name: null,
    role: 'user',
    created_at: '2026-01-05T00:00:00Z',
    last_synced_at: null,
    banned_until: '2999-01-01T00:00:00Z',
  },
]

function setup(rpc: FakeSupabaseOptions['rpc'] = {}) {
  const fake = createFakeSupabase({
    session: { userId: 'me', email: 'me@example.com' },
    role: 'admin',
    rpc: { admin_list_users: () => ({ data: rows }), admin_set_role: () => ({}), ...rpc },
  })
  renderAdmin('/users', fake)
  return fake
}

describe('UsersPage', () => {
  it('lists users, locking the role of the signed-in admin', async () => {
    setup()
    const other = (await screen.findByRole('link', { name: 'other@example.com' })).closest('tr')!
    expect(screen.getByRole('link', { name: 'other@example.com' })).toHaveAttribute('href', '/users/other')
    const mine = screen.getByRole('link', { name: 'me@example.com' }).closest('tr')!
    expect(within(mine).getByRole('combobox')).toBeDisabled()
    expect(within(other).getByRole('combobox')).toBeEnabled()
    expect(within(other).getByText(text.users.banned)).toBeInTheDocument()
    expect(within(mine).getByText(text.users.active)).toBeInTheDocument()
    expect(within(other).getAllByText('—')).toHaveLength(2)
  })

  it('changes a role right away', async () => {
    const fake = setup()
    const other = (await screen.findByRole('link', { name: 'other@example.com' })).closest('tr')!
    await userEvent.selectOptions(within(other).getByRole('combobox'), 'teacher')
    await waitFor(() =>
      expect(fake.calls).toContainEqual({
        type: 'rpc',
        name: 'admin_set_role',
        args: { p_user: 'other', p_role: 'teacher' },
      }),
    )
  })

  it('reverts the select and shows the error when the change fails', async () => {
    setup({ admin_set_role: () => ({ error: { code: 'PT422', message: 'invalid_role' } }) })
    const other = (await screen.findByRole('link', { name: 'other@example.com' })).closest('tr')!
    const select = within(other).getByRole('combobox')
    await userEvent.selectOptions(select, 'teacher')
    expect(await screen.findByText(/Không đổi được vai trò/)).toBeInTheDocument()
    await waitFor(() => expect(select).toHaveValue('user'))
    expect(within(other).getByRole('option', { name: text.roleNames.user })).toHaveProperty('selected', true)
  })

  it('shows a retryable error when the list cannot be loaded', async () => {
    let fail = true
    const fake = setup({
      admin_list_users: () => (fail ? { error: { code: 'XX000', message: 'boom' } } : { data: rows }),
    })
    expect(await screen.findByText(text.users.loadError)).toBeInTheDocument()
    fail = false
    await userEvent.click(screen.getByRole('button', { name: text.retry }))
    expect(await screen.findByRole('link', { name: 'other@example.com' })).toBeInTheDocument()
    expect(fake.calls.filter((c) => c.name === 'admin_list_users')).toHaveLength(2)
  })

  it('searches after typing stops', async () => {
    const fake = setup()
    await screen.findByRole('link', { name: 'other@example.com' })
    await userEvent.type(screen.getByRole('searchbox'), 'oth')
    await waitFor(() =>
      expect(fake.calls).toContainEqual({ type: 'rpc', name: 'admin_list_users', args: { p_search: 'oth' } }),
    )
    expect(fake.calls.filter((c) => c.name === 'admin_list_users')).toHaveLength(2)
  })
})
