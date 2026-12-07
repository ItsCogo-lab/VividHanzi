import { Route, Routes } from 'react-router'
import { useAdminAuth } from './auth/adminAuthContext.ts'
import { RequireAdmin } from './auth/RequireAdmin.tsx'
import { AdminLayout } from './layout/AdminLayout.tsx'
import { DashboardPage } from './pages/DashboardPage.tsx'
import { LoadErrorPage } from './pages/LoadErrorPage.tsx'
import { NoAccessPage } from './pages/NoAccessPage.tsx'
import { NotFoundPage } from './pages/NotFoundPage.tsx'
import { SignInPage } from './pages/SignInPage.tsx'
import { text } from './text.ts'

/**
 * The admin app's screens. Nothing but sign-in is shown until the user is
 * known to be a teacher or an admin; admin-only pages also go in <RequireAdmin>.
 */
export function AdminRoutes() {
  const auth = useAdminAuth()
  switch (auth.status) {
    case 'unconfigured':
      return <Message>{text.unconfigured}</Message>
    case 'loading':
      return <Message>{text.loading}</Message>
    case 'signed-out':
      return <SignInPage />
    case 'error':
      return <LoadErrorPage />
    case 'no-access':
      return <NoAccessPage />
    case 'ready':
      return (
        <Routes>
          <Route element={<AdminLayout />}>
            <Route index element={<DashboardPage />} />
            <Route
              path="users"
              element={
                // Placeholder until the users page exists
                <RequireAdmin>
                  <h1 className="text-2xl font-semibold">{text.navUsers}</h1>
                </RequireAdmin>
              }
            />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      )
  }
}

function Message({ children }: { children: string }) {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <p role="status" className="text-ink-muted">
        {children}
      </p>
    </main>
  )
}
