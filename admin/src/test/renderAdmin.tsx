import type { SupabaseClient } from '@supabase/supabase-js'
import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { AdminProviders } from '../AdminProviders.tsx'
import { AdminRoutes } from '../AdminRoutes.tsx'

/** Renders the admin app at `path`, with `client` as the Supabase client (`null` = not configured). */
export function renderAdmin(path: string, client: SupabaseClient | null) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AdminProviders client={client}>
        <AdminRoutes />
      </AdminProviders>
    </MemoryRouter>,
  )
}
