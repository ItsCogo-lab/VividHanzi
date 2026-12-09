import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Button } from '../../../src/components/ui/Button.tsx'
import { PageHeader } from '../../../src/components/ui/PageHeader.tsx'
import { useAdminAuth } from '../auth/adminAuthContext.ts'
import { isRole, type Role } from '../auth/roles.ts'
import { text } from '../text.ts'
import { isBanned, listUsers, setUserBanned, setUserRole, type AdminUser } from './usersApi.ts'

const ROLE_OPTIONS: readonly Role[] = ['user', 'teacher', 'admin']
const SEARCH_DELAY_MS = 300

const formatDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('vi-VN') : '—')

export function UsersPage() {
  const auth = useAdminAuth()
  const [input, setInput] = useState('')
  const [search, setSearch] = useState('')
  const [users, setUsers] = useState<AdminUser[] | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [reload, setReload] = useState(0)
  const [roleError, setRoleError] = useState<string | null>(null)
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set())

  useEffect(() => {
    const timer = setTimeout(() => setSearch(input.trim()), SEARCH_DELAY_MS)
    return () => clearTimeout(timer)
  }, [input])

  const client = auth.status === 'ready' ? auth.client : null
  useEffect(() => {
    if (!client) return
    let cancelled = false
    listUsers(client, search).then(
      (list) => {
        if (cancelled) return
        setUsers(list)
        setLoadFailed(false)
      },
      () => {
        if (!cancelled) setLoadFailed(true)
      },
    )
    return () => {
      cancelled = true
    }
  }, [client, search, reload])

  const changeRole = useCallback(
    async (user: AdminUser, role: Role) => {
      if (!client) return
      setRoleError(null)
      setUsers((list) => list && list.map((u) => (u.id === user.id ? { ...u, role } : u)))
      setPending((ids) => new Set(ids).add(user.id))
      try {
        await setUserRole(client, user.id, role)
      } catch (error) {
        setUsers((list) => list && list.map((u) => (u.id === user.id ? { ...u, role: user.role } : u)))
        setRoleError(text.users.roleError(error instanceof Error ? error.message : ''))
      } finally {
        setPending((ids) => {
          const next = new Set(ids)
          next.delete(user.id)
          return next
        })
      }
    },
    [client],
  )

  const changeBan = useCallback(
    async (user: AdminUser, banned: boolean) => {
      if (!client) return
      setRoleError(null)
      setPending((ids) => new Set(ids).add(user.id))
      try {
        await setUserBanned(client, user.id, banned)
        setReload((n) => n + 1)
      } catch (error) {
        setRoleError(text.users.banActionError(error instanceof Error ? error.message : ''))
      } finally {
        setPending((ids) => {
          const next = new Set(ids)
          next.delete(user.id)
          return next
        })
      }
    },
    [client],
  )

  if (auth.status !== 'ready') return null
  const now = new Date()

  return (
    <>
      <PageHeader title={text.navUsers} />
      <input
        type="search"
        value={input}
        onChange={(event) => setInput(event.target.value)}
        placeholder={text.users.searchPlaceholder}
        aria-label={text.users.searchPlaceholder}
        className="mb-4 w-full max-w-sm rounded-xl border border-line bg-surface px-3 py-2"
      />
      {roleError && (
        <p role="alert" className="mb-4 text-danger">
          {roleError}
        </p>
      )}
      {loadFailed && (
        <div className="mb-4 flex items-center gap-3">
          <p role="alert" className="text-danger">
            {text.users.loadError}
          </p>
          <Button onClick={() => setReload((n) => n + 1)}>{text.retry}</Button>
        </div>
      )}
      {users && (
        <div className="overflow-x-auto rounded-xl border border-line bg-surface">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-line text-sm text-ink-muted">
                {text.users.columns.map((header) => (
                  <th key={header} scope="col" className="py-2 pr-4 font-medium">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {users.map((user) => (
                <tr key={user.id}>
                  <td className="py-2 pr-4">
                    <Link to={`/users/${user.id}`} className="text-accent-strong hover:underline">
                      {user.email}
                    </Link>
                  </td>
                  <td className="py-2 pr-4">{user.displayName ?? '—'}</td>
                  <td className="py-2 pr-4">
                    <select
                      aria-label={text.users.roleOf(user.email)}
                      value={user.role}
                      disabled={user.id === auth.userId || pending.has(user.id)}
                      onChange={(event) => {
                        const role = event.target.value
                        if (isRole(role)) void changeRole(user, role)
                      }}
                      className="rounded-lg border border-line bg-surface px-2 py-1 disabled:opacity-60"
                    >
                      {ROLE_OPTIONS.map((role) => (
                        <option key={role} value={role}>
                          {text.roleNames[role]}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-2 pr-4 tabular-nums">{formatDate(user.createdAt)}</td>
                  <td className="py-2 pr-4 tabular-nums">{formatDate(user.lastSyncedAt)}</td>
                  <td className="py-2 pr-4">
                    <span className="mr-3">{isBanned(user, now) ? text.users.banned : text.users.active}</span>
                    {user.id !== auth.userId && (
                      <Button variant="secondary" disabled={pending.has(user.id)} onClick={() => void changeBan(user, !isBanned(user, now))}>
                        {isBanned(user, now) ? text.users.unban : text.users.ban}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-4 text-sm text-ink-muted">{text.users.banNote}</p>
    </>
  )
}
