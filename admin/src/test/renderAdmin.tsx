import type { SupabaseClient } from '@supabase/supabase-js'
import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import type { DictionaryChunk } from '../../../src/features/dictionary/fullDictionary.ts'
import { createMemoryCache } from '../../../src/features/dictionary/runtime/dictionaryCache.ts'
import { AdminProviders } from '../AdminProviders.tsx'
import { AdminRoutes } from '../AdminRoutes.tsx'

const EMPTY_CHUNK: DictionaryChunk = { characters: [], words: [] }

/**
 * Renders the admin app at `path`, with `client` as the Supabase client (`null` = not configured).
 * `fetchFn` answers requests for the app's static files (e.g. `examples/hsk1.json`).
 */
export function renderAdmin(path: string, client: SupabaseClient | null, { fetchFn, loadChunk = async () => EMPTY_CHUNK }: { fetchFn?: typeof fetch; loadChunk?: () => Promise<DictionaryChunk> } = {}) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AdminProviders client={client} loadChunk={loadChunk} cache={createMemoryCache()} fetchFn={fetchFn}>
        <AdminRoutes />
      </AdminProviders>
    </MemoryRouter>,
  )
}
