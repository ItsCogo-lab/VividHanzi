import type { SupabaseClient } from '@supabase/supabase-js'
import type { ReactNode } from 'react'
import { AdminAuthProvider } from './auth/AdminAuthProvider.tsx'

type AdminProvidersProps = {
  /** `undefined` = the project in `.env.*`; `null` = not configured; a client = use it (tests). */
  client?: SupabaseClient | null
  children: ReactNode
}

/** State shared by the whole admin app. Tests (renderAdmin) use it just like <App>. */
export function AdminProviders({ client, children }: AdminProvidersProps) {
  return <AdminAuthProvider client={client}>{children}</AdminAuthProvider>
}
