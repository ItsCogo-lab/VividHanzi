import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { createFakeSupabase } from '../test/fakeSupabase.ts'
import { renderAdmin } from '../test/renderAdmin.tsx'
import { text } from '../text.ts'

const open = () =>
  renderAdmin('/', createFakeSupabase({ session: { userId: 'me', email: 'me@example.com' }, role: 'admin', tables: { content: [] } }))

afterEach(() => localStorage.clear())

describe('AdminLayout sidebar', () => {
  it('shows the sidebar by default', async () => {
    open()
    expect(await screen.findByRole('navigation')).toBeVisible()
    expect(screen.getByRole('button', { name: text.sidebar.hide })).toHaveAttribute('aria-expanded', 'true')
  })

  it('hides and shows the sidebar, moving focus to the other button', async () => {
    const user = userEvent.setup()
    open()
    await user.click(await screen.findByRole('button', { name: text.sidebar.hide }))
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: text.signOut })).not.toBeInTheDocument()
    const show = screen.getByRole('button', { name: text.sidebar.show })
    expect(show).toHaveFocus()
    expect(show).toHaveAttribute('aria-expanded', 'false')
    await user.keyboard('{Enter}')
    expect(screen.getByRole('navigation')).toBeVisible()
    expect(screen.getByRole('button', { name: text.sidebar.hide })).toHaveFocus()
  })

  it('remembers the choice in the browser', async () => {
    const user = userEvent.setup()
    const { unmount } = open()
    await user.click(await screen.findByRole('button', { name: text.sidebar.hide }))
    unmount()
    open()
    expect(await screen.findByRole('button', { name: text.sidebar.show })).toBeInTheDocument()
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
  })
})
