import type { SupabaseClient } from '@supabase/supabase-js'
import type { ReactNode } from 'react'
import { DictionaryProvider } from '../../src/features/dictionary/DictionaryProvider.tsx'
import type { LoadChunk } from '../../src/features/dictionary/dictionaryStore.ts'
import type { DictionaryCache } from '../../src/features/dictionary/runtime/dictionaryCache.ts'
import { RuntimeSourcesProvider } from '../../src/features/dictionary/runtime/RuntimeSourcesProvider.tsx'
import { AdminAuthProvider } from './auth/AdminAuthProvider.tsx'

type AdminProvidersProps = {
  /** `undefined` = the project in `.env.*`; `null` = not configured; a client = use it (tests). */
  client?: SupabaseClient | null
  /** Where the full dictionary chunks come from; the data repository by default. Tests pass an empty one. */
  loadChunk?: LoadChunk
  /** Cache for the dictionary's external sources; IndexedDB by default. */
  cache?: DictionaryCache
  children: ReactNode
}

/** State shared by the whole admin app. Tests (renderAdmin) use it just like <App>. */
export function AdminProviders({ client, loadChunk, cache, children }: AdminProvidersProps) {
  return (
    <AdminAuthProvider client={client}>
      <RuntimeSourcesProvider cache={cache}>
        <DictionaryProvider loadChunk={loadChunk}>{children}</DictionaryProvider>
      </RuntimeSourcesProvider>
    </AdminAuthProvider>
  )
}
