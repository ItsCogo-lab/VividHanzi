import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Button } from '../../../src/components/ui/Button.tsx'
import type { ContentStatus } from '../../../src/features/content/types.ts'
import { useAdminAuth } from '../auth/adminAuthContext.ts'
import { countContentByStatus, listContent } from '../content/contentApi.ts'
import { StatusBadge } from '../content/StatusBadge.tsx'
import { text } from '../text.ts'

const STATUSES: ContentStatus[] = ['draft', 'in_review', 'changes_requested', 'published', 'archived']

interface Figures {
  counts: Record<ContentStatus, number>
  mineNeedingChanges: number
}

/** Admin home: greeting and content counts by status. */
export function DashboardPage() {
  const auth = useAdminAuth()
  const [figures, setFigures] = useState<Figures | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [reload, setReload] = useState(0)

  const client = auth.status === 'ready' ? auth.client : null
  const userId = auth.status === 'ready' ? auth.userId : null
  const role = auth.status === 'ready' ? auth.role : null
  useEffect(() => {
    if (!client) return
    let cancelled = false
    const mine =
      role === 'admin'
        ? Promise.resolve(0)
        : listContent(client, { status: 'changes_requested' }).then(
            (rows) => rows.filter((row) => row.authorId === userId).length,
          )
    Promise.all([countContentByStatus(client), mine]).then(
      ([counts, mineNeedingChanges]) => {
        if (cancelled) return
        setFigures({ counts, mineNeedingChanges })
        setLoadFailed(false)
      },
      () => {
        if (!cancelled) setLoadFailed(true)
      },
    )
    return () => {
      cancelled = true
    }
  }, [client, userId, role, reload])

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">{text.navDashboard}</h1>
      {auth.status === 'ready' && <p className="text-ink-muted">{text.greeting(auth.email)}</p>}
      {loadFailed && (
        <div className="flex items-center gap-3">
          <p role="alert" className="text-danger">
            {text.contentLoadError}
          </p>
          <Button variant="secondary" onClick={() => setReload((n) => n + 1)}>
            {text.retry}
          </Button>
        </div>
      )}
      {figures && (
        <>
          {role === 'admin' && <p className="font-medium">{text.pendingReview(figures.counts.in_review)}</p>}
          {role === 'teacher' && <p className="font-medium">{text.needsChanges(figures.mineNeedingChanges)}</p>}
          <ul className="flex flex-wrap gap-3">
            {STATUSES.map((status) => (
              <li key={status}>
                <Link
                  to={`/content?status=${status}`}
                  className="flex min-w-36 flex-col items-start gap-2 rounded-xl border border-line bg-surface px-4 py-3 hover:border-accent"
                >
                  <span className="block text-2xl font-semibold tabular-nums">{figures.counts[status]}</span>
                  <StatusBadge status={status} />
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
