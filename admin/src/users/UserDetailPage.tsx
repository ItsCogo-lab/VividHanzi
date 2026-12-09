import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { Button } from '../../../src/components/ui/Button.tsx'
import { PageHeader } from '../../../src/components/ui/PageHeader.tsx'
import { useDictionaryStore } from '../../../src/features/dictionary/dictionaryContext.ts'
import { loadItemDescriber } from '../../../src/features/export/describeItems.ts'
import { useAdminAuth } from '../auth/adminAuthContext.ts'
import type { Role } from '../auth/roles.ts'
import { text } from '../text.ts'
import { loadUserProfile, loadUserSnapshot, readSnapshotData, summarizeSnapshot } from './userData.ts'

type Loaded = { email: string; role: Role; updatedAt: string | null; summary: string | null }
type State = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: Loaded }

/** Read-only: a user's study summary, built from the data their app synced. */
export function UserDetailPage() {
  const auth = useAdminAuth()
  const { userId } = useParams()
  const store = useDictionaryStore()
  const [state, setState] = useState<State>({ status: 'loading' })
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>('idle')

  const client = auth.status === 'ready' ? auth.client : null
  useEffect(() => {
    if (!client || !userId) return
    let cancelled = false
    ;(async () => {
      const [profile, synced] = await Promise.all([loadUserProfile(client, userId), loadUserSnapshot(client, userId)])
      let summary: string | null = null
      if (synced) {
        const { progress, customSets } = readSnapshotData(synced.snapshot)
        const describe = await loadItemDescriber(store, progress, customSets)
        summary = summarizeSnapshot(synced.snapshot, describe, new Date())
      }
      return { profile, synced, summary }
    })().then(
      ({ profile, synced, summary }) => {
        if (cancelled) return
        setState({
          status: 'ready',
          data: {
            email: profile?.email ?? userId,
            role: profile?.role ?? 'user',
            updatedAt: synced?.updatedAt ?? null,
            summary,
          },
        })
      },
      () => !cancelled && setState({ status: 'error' }),
    )
    return () => {
      cancelled = true
    }
  }, [client, userId, store])

  const copy = async (summary: string) => {
    try {
      await navigator.clipboard.writeText(summary)
      setCopyStatus('copied')
    } catch {
      setCopyStatus('failed')
    }
  }

  const back = (
    <Link to="/users" className="mb-4 inline-block text-accent-strong hover:underline">
      {text.users.detail.back}
    </Link>
  )

  if (state.status === 'loading') return <p role="status" className="text-ink-muted">{text.loading}</p>
  if (state.status === 'error') {
    return (
      <>
        {back}
        <p role="alert" className="text-danger">
          {text.users.detail.loadError}
        </p>
      </>
    )
  }
  const { email, role, updatedAt, summary } = state.data
  return (
    <>
      {back}
      <PageHeader title={email} />
      <p className="mb-4 text-ink-muted">
        {text.roleNames[role]} · {text.users.detail.lastSynced(updatedAt ? new Date(updatedAt).toLocaleString('vi-VN') : '—')}
      </p>
      {summary === null ? (
        <p>{text.users.detail.noData}</p>
      ) : (
        <>
          <div className="mb-3 flex items-center gap-3">
            <Button variant="secondary" onClick={() => void copy(summary)}>{text.users.detail.copy}</Button>
            {copyStatus !== 'idle' && (
              <span role="status" className="text-sm text-ink-muted">
                {copyStatus === 'copied' ? text.users.detail.copied : text.users.detail.copyFailed}
              </span>
            )}
          </div>
          <pre
            aria-label={text.users.detail.summaryLabel}
            className="overflow-x-auto whitespace-pre-wrap rounded-xl border border-line bg-surface p-4 text-sm"
          >
            {summary}
          </pre>
        </>
      )}
    </>
  )
}
