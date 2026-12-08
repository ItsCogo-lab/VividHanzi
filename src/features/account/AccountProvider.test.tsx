import { render, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getUiLocale } from '../../i18n/index.ts'
import { memoryStorage } from '../../test/memoryStorage.ts'
import { AccountProvider } from './AccountProvider.tsx'

vi.mock('../sync/sync.ts', () => ({ syncUserData: vi.fn(async () => true) }))
vi.mock('./supabase.ts', () => ({
  getSupabaseConfig: () => null,
  createSupabaseCloud: () => ({}),
  loadSupabaseClient: async () => ({
    auth: {
      onAuthStateChange: (callback: (event: string, session: unknown) => void) => {
        setTimeout(() => callback('SIGNED_IN', { user: { id: 'u1', email: 'a@b.c' } }), 0)
        return { data: { subscription: { unsubscribe: () => {} } } }
      },
    },
  }),
}))

describe('AccountProvider', () => {
  afterEach(() => vi.unstubAllGlobals())

  async function syncWith(uiLanguage: string) {
    const reload = vi.fn()
    vi.stubGlobal('location', { ...window.location, reload })
    const storage = memoryStorage({ 'hanzivocab.settings': JSON.stringify({ version: 1, uiLanguage }) })
    const { syncUserData } = await import('../sync/sync.ts')
    vi.mocked(syncUserData).mockClear()
    render(<AccountProvider storage={storage} config={{ url: 'http://x', publishableKey: 'k' }}>{() => null}</AccountProvider>)
    await waitFor(() => expect(syncUserData).toHaveBeenCalled())
    await new Promise((resolve) => setTimeout(resolve, 20))
    return reload
  }

  it('reloads when a synced interface language differs from the active one', async () => {
    expect(getUiLocale()).toBe('en')
    expect(await syncWith('vi')).toHaveBeenCalled()
  })

  it('does not reload when the language is the same', async () => {
    expect(await syncWith('en')).not.toHaveBeenCalled()
  })
})
