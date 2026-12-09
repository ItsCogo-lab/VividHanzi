import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { Button } from '../../../src/components/ui/Button.tsx'
import { useAdminAuth } from '../auth/adminAuthContext.ts'
import { countContentByStatus } from '../content/contentApi.ts'
import { text } from '../text.ts'

const groupClasses = 'mt-4 mb-1 px-3 text-xs font-semibold tracking-wide text-ink-muted uppercase'

const linkClasses = ({ isActive }: { isActive: boolean }) =>
  `block rounded-xl px-3 py-2 font-medium transition-colors ${
    isActive ? 'bg-accent-soft text-accent-strong' : 'text-ink hover:bg-paper'
  }`

/** Desktop layout: sidebar on the left (navigation, account), page on the right. */
export function AdminLayout() {
  const auth = useAdminAuth()
  const pending = usePendingReviewCount()
  if (auth.status !== 'ready') return null

  return (
    <div className="flex min-h-screen bg-paper text-ink">
      <aside className="flex w-64 shrink-0 flex-col border-r border-line bg-surface p-4">
        <p className="mb-6 px-3 text-lg font-semibold">{text.appName}</p>
        <nav className="flex flex-col gap-1">
          <NavLink to="/" end className={linkClasses}>
            {text.navDashboard}
          </NavLink>
          <p className={groupClasses}>{text.navGroupContent}</p>
          <NavLink to="/courses" className={linkClasses}>
            {text.navCourses}
          </NavLink>
          <NavLink to="/topic-sets" className={linkClasses}>
            {text.navTopicSets}
          </NavLink>
          <NavLink to="/grammar" className={linkClasses}>
            {text.navGrammar}
          </NavLink>
          <NavLink to="/readings" className={linkClasses}>
            {text.navReadings}
          </NavLink>
          {auth.role === 'admin' && (
            <>
              <NavLink to="/review-queue" className={linkClasses}>
                {pending === null ? text.navReviewQueue : `${text.navReviewQueue} (${pending})`}
              </NavLink>
              <p className={groupClasses}>{text.navGroupSystem}</p>
              <NavLink to="/users" className={linkClasses}>
                {text.navUsers}
              </NavLink>
              <NavLink to="/ai" className={linkClasses}>
                {text.navAi}
              </NavLink>
            </>
          )}
        </nav>
        <div className="mt-auto flex flex-col gap-2 border-t border-line px-3 pt-4">
          <p className="truncate text-sm" title={auth.email}>
            {auth.email}
          </p>
          <p className="text-sm text-ink-muted">{text.roleNames[auth.role]}</p>
          <Button variant="secondary" onClick={() => void auth.signOut()}>
            {text.signOut}
          </Button>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-8">
        <Outlet />
      </main>
    </div>
  )
}

/** Items waiting for review, for the admin's sidebar; null for teachers, while loading, or when it fails. */
function usePendingReviewCount(): number | null {
  const auth = useAdminAuth()
  const [count, setCount] = useState<number | null>(null)
  // Refetched on every page change, so publishing or sending back shows up in the count
  const { pathname } = useLocation()
  const client = auth.status === 'ready' && auth.role === 'admin' ? auth.client : null
  useEffect(() => {
    if (!client) return
    let cancelled = false
    countContentByStatus(client).then(
      (counts) => {
        if (!cancelled) setCount(counts.in_review)
      },
      () => {},
    )
    return () => {
      cancelled = true
    }
  }, [client, pathname])
  return client ? count : null
}
