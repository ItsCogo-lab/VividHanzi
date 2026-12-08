import { useEffect, useId, useState } from 'react'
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

/** Lower case, without Vietnamese accents: "Đồ ăn" matches "do an". */
const fold = (value: string) =>
  value
    .normalize('NFD')
    .replace(/\p{Mn}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()

interface Loaded {
  /** The filters the rows were loaded for: rows of other filters are never shown. */
  key: string
  rows: ContentRow[]
  names: Map<string, string>
}

export function ContentListPage() {
  const auth = useAdminAuth()
  const id = useId()
  const [params, setParams] = useSearchParams()
  const status = asStatus(params.get('status'))
  const kind = asKind(params.get('kind'))
  const author = params.get('author') ?? ''
  const [search, setSearch] = useState('')
  const key = `${kind ?? ''}|${status ?? ''}`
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
        setLoaded({ key, rows, names })
        setLoadFailed(false)
      },
      () => {
        if (!cancelled) setLoadFailed(true)
      },
    )
    return () => {
      cancelled = true
    }
  }, [client, kind, status, key, reload])

  if (auth.status !== 'ready') return null

  const filterLink = (next: { kind?: ContentKind; status?: ContentStatus }) => {
    const query = new URLSearchParams()
    if (next.kind) query.set('kind', next.kind)
    if (next.status) query.set('status', next.status)
    if (author) query.set('author', author)
    const qs = query.toString()
    return qs ? `/content?${qs}` : '/content'
  }

  const setAuthor = (value: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set('author', value)
    else next.delete('author')
    setParams(next, { replace: true })
  }

  const current = loaded?.key === key ? loaded : null
  const query = fold(search.trim())
  const rows = (current?.rows ?? []).filter(
    (row) =>
      (author === '' || row.authorId === author) &&
      (query === '' || fold(contentTitle(row.kind, row.draft)).includes(query) || fold(row.slug).includes(query)),
  )
  const authors = [...(current?.names ?? [])].sort(([, a], [, b]) => a.localeCompare(b, 'vi'))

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
        <Link to="/content/new?kind=reading" className="text-accent-strong hover:underline">
          {text.newReading}
        </Link>
        <Link to="/content/new?kind=course" className="text-accent-strong hover:underline">
          {text.newCourse}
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
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="flex min-w-60 flex-1 flex-col gap-1">
          <label htmlFor={`${id}-search`} className="text-sm font-medium">
            {text.contentSearch}
          </label>
          <input
            id={`${id}-search`}
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            autoComplete="off"
            className="rounded-xl border border-line bg-surface px-3 py-2"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-author`} className="text-sm font-medium">
            {text.contentAuthor}
          </label>
          <select
            id={`${id}-author`}
            value={author}
            onChange={(event) => setAuthor(event.target.value)}
            className="rounded-xl border border-line bg-surface px-3 py-2"
          >
            <option value="">{text.contentAllAuthors}</option>
            {authors.map(([authorId, name]) => (
              <option key={authorId} value={authorId}>
                {name}
              </option>
            ))}
            {/* An author from the address that the names don't list still shows as chosen */}
            {author !== '' && current && !current.names.has(author) && <option value={author}>{author}</option>}
          </select>
        </div>
      </div>
      {!current && !loadFailed && (
        <p role="status" className="text-ink-muted">
          {text.loading}
        </p>
      )}
      {current && current.rows.length === 0 && <p className="text-ink-muted">{text.contentEmpty}</p>}
      {current && current.rows.length > 0 && rows.length === 0 && <p className="text-ink-muted">{text.contentNoMatch}</p>}
      {current && rows.length > 0 && (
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
              {rows.map((row) => (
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
                  <td className="py-2 pr-4">{(row.authorId && current.names.get(row.authorId)) || '—'}</td>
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
