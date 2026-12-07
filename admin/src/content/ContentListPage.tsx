import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Button } from '../../../src/components/ui/Button.tsx'
import { PageHeader } from '../../../src/components/ui/PageHeader.tsx'
import type { ContentKind, ContentStatus } from '../../../src/features/content/types.ts'
import { useAdminAuth } from '../auth/adminAuthContext.ts'
import { text } from '../text.ts'
import { contentTitle, listContent, listStaffNames, type ContentRow } from './contentApi.ts'
import { StatusBadge } from './StatusBadge.tsx'

const STATUSES: ContentStatus[] = ['draft', 'in_review', 'changes_requested', 'published', 'archived']
const KINDS: ContentKind[] = ['topic_set', 'grammar', 'reading']

const asStatus = (value: string | null) => STATUSES.find((s) => s === value)
const asKind = (value: string | null) => KINDS.find((k) => k === value)

const formatDate = (iso: string) => new Date(iso).toLocaleDateString('vi-VN')

interface Loaded {
  rows: ContentRow[]
  names: Map<string, string>
}

export function ContentListPage() {
  const auth = useAdminAuth()
  const [params] = useSearchParams()
  const status = asStatus(params.get('status'))
  const kind = asKind(params.get('kind'))
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [reload, setReload] = useState(0)

  const client = auth.status === 'ready' ? auth.client : null
  useEffect(() => {
    if (!client) return
    let cancelled = false
    Promise.all([
      listContent(client, { kind, status }),
      listStaffNames(client).catch(() => new Map<string, string>()),
    ]).then(
      ([rows, names]) => {
        if (cancelled) return
        setLoaded({ rows, names })
        setLoadFailed(false)
      },
      () => {
        if (!cancelled) setLoadFailed(true)
      },
    )
    return () => {
      cancelled = true
    }
  }, [client, kind, status, reload])

  if (auth.status !== 'ready') return null

  const filterLink = (next: { kind?: ContentKind; status?: ContentStatus }) => {
    const query = new URLSearchParams()
    if (next.kind) query.set('kind', next.kind)
    if (next.status) query.set('status', next.status)
    const qs = query.toString()
    return qs ? `/content?${qs}` : '/content'
  }

  return (
    <>
      <PageHeader title={text.navContent} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {STATUSES.map((s) => (
          <Link
            key={s}
            to={filterLink({ kind, status: s === status ? undefined : s })}
            aria-current={s === status ? 'true' : undefined}
            className={`rounded-full border border-line px-3 py-1 text-sm ${s === status ? 'bg-accent-soft text-accent-strong' : ''}`}
          >
            {text.statusNames[s]}
          </Link>
        ))}
        <Link to="/content/new?kind=topic_set" className="ml-auto text-accent-strong hover:underline">
          {text.newTopicSet}
        </Link>
        <Link to="/content/new?kind=grammar" className="text-accent-strong hover:underline">
          {text.newGrammar}
        </Link>
      </div>
      {loadFailed && (
        <div className="mb-4 flex items-center gap-3">
          <p role="alert" className="text-danger">
            {text.contentLoadError}
          </p>
          <Button onClick={() => setReload((n) => n + 1)}>{text.retry}</Button>
        </div>
      )}
      {loaded && loaded.rows.length === 0 && <p className="text-ink-muted">{text.contentEmpty}</p>}
      {loaded && loaded.rows.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-line text-sm text-ink-muted">
                {text.contentColumns.map((header) => (
                  <th key={header} scope="col" className="py-2 pr-4 font-medium">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {loaded.rows.map((row) => (
                <tr key={row.id}>
                  <td className="py-2 pr-4">
                    <Link to={`/content/${row.id}`} className="text-accent-strong hover:underline">
                      {contentTitle(row.kind, row.draft)}
                    </Link>
                  </td>
                  <td className="py-2 pr-4">{text.kindNames[row.kind]}</td>
                  <td className="py-2 pr-4">
                    <StatusBadge status={row.status} />
                  </td>
                  <td className="py-2 pr-4">{(row.authorId && loaded.names.get(row.authorId)) || '—'}</td>
                  <td className="py-2 pr-4 tabular-nums">{formatDate(row.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
