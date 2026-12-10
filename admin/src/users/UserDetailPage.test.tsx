import { primaryButtons } from '../test/primaryButtons.ts'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { PROGRESS_STORAGE_KEY } from '../../../src/features/progress/storage.ts'
import { createEmptyProgress, recordAnswer } from '../../../src/features/progress/progress.ts'
import { createFakeSupabase } from '../test/fakeSupabase.ts'
import { renderAdmin } from '../test/renderAdmin.tsx'
import { text } from '../text.ts'

const profiles = [{ id: 'u1', email: 'learner@example.com', display_name: null, role: 'user' }]

function setup(userData: unknown[], tableErrors = {}) {
  const fake = createFakeSupabase({
    session: { userId: 'me', email: 'me@example.com' },
    role: 'admin',
    tables: {
      profiles: [{ id: 'me', email: 'me@example.com', display_name: null, role: 'admin' }, ...profiles],
      user_data: userData,
    },
    tableErrors,
  })
  renderAdmin('/users/u1', fake)
}

describe('UserDetailPage', () => {
  it('shows the study summary and copies it', async () => {
    const progress = recordAnswer(createEmptyProgress(), 'word:你好', true, new Date(), { meaning: true })
    setup([{ user_id: 'u1', data: { [PROGRESS_STORAGE_KEY]: { version: 1, ...progress } }, updated_at: '2026-02-03T00:00:00Z' }])
    expect(await screen.findByRole('heading', { name: 'learner@example.com' })).toBeInTheDocument()
    expect(await screen.findByText(/# My Chinese study data/)).toBeInTheDocument()
    expect(screen.getByText(text.roleNames.user, { exact: false })).toBeInTheDocument()
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()

    const writeText = vi.fn(async () => undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    await userEvent.click(screen.getByRole('button', { name: text.users.detail.copy }))
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('# My Chinese study data'))
    expect(await screen.findByText(text.users.detail.copied)).toBeInTheDocument()
  })

  it('has no red button on the summary', async () => {
    const progress = recordAnswer(createEmptyProgress(), 'word:你好', true, new Date(), { meaning: true })
    setup([{ user_id: 'u1', data: { [PROGRESS_STORAGE_KEY]: { version: 1, ...progress } }, updated_at: '2026-02-03T00:00:00Z' }])
    await screen.findByText(/# My Chinese study data/)
    expect(primaryButtons()).toHaveLength(0)
  })

  it('says so when the user has not synced anything', async () => {
    setup([])
    expect(await screen.findByText(text.users.detail.noData)).toBeInTheDocument()
  })

  it('shows an error when the data cannot be read', async () => {
    setup([], { user_data: { code: '', message: 'boom' } })
    expect(await screen.findByRole('alert', { name: '' })).toHaveTextContent(text.users.detail.loadError)
  })
})
