import { useAdminAuth } from '../auth/adminAuthContext.ts'
import { text } from '../text.ts'

/** Admin home. For now only a greeting; figures come later. */
export function DashboardPage() {
  const auth = useAdminAuth()
  return (
    <div className="flex flex-col gap-2">
      <h1 className="text-2xl font-semibold">{text.navDashboard}</h1>
      {auth.status === 'ready' && <p className="text-ink-muted">{text.greeting(auth.email)}</p>}
    </div>
  )
}
