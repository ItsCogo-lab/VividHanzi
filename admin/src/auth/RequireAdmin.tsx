import type { ReactNode } from 'react'
import { NoAccessPage } from '../pages/NoAccessPage.tsx'
import { useAdminAuth } from './adminAuthContext.ts'

/** Admin-only pages: a teacher sees "no access" instead. */
export function RequireAdmin({ children }: { children: ReactNode }) {
  const auth = useAdminAuth()
  if (auth.status !== 'ready' || auth.role !== 'admin') return <NoAccessPage />
  return children
}
