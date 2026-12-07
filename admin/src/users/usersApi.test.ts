import { describe, expect, it } from 'vitest'
import { AdminApiError } from '../lib/apiError.ts'
import { createFakeSupabase } from '../test/fakeSupabase.ts'
import { isBanned, listUsers, setUserBanned, setUserRole, type AdminUser } from './usersApi.ts'

const row = {
  id: 'a',
  email: 'a@example.com',
  display_name: 'A',
  role: 'teacher',
  created_at: '2026-01-02T00:00:00Z',
  last_synced_at: null,
  banned_until: null,
}

describe('listUsers', () => {
  it('sends the search and maps rows to camelCase', async () => {
    const fake = createFakeSupabase({ rpc: { admin_list_users: () => ({ data: [row] }) } })
    const users = await listUsers(fake, 'a')
    expect(fake.calls).toEqual([{ type: 'rpc', name: 'admin_list_users', args: { p_search: 'a' } }])
    expect(users).toEqual([
      {
        id: 'a',
        email: 'a@example.com',
        displayName: 'A',
        role: 'teacher',
        createdAt: '2026-01-02T00:00:00Z',
        lastSyncedAt: null,
        bannedUntil: null,
      },
    ])
  })

  it('sends null without a search', async () => {
    const fake = createFakeSupabase({ rpc: { admin_list_users: () => ({ data: [] }) } })
    await listUsers(fake)
    expect(fake.calls[0]?.args).toEqual({ p_search: null })
  })

  it('throws an AdminApiError on failure', async () => {
    const fake = createFakeSupabase({
      rpc: { admin_list_users: () => ({ error: { code: '42501', message: 'forbidden' } }) },
    })
    await expect(listUsers(fake)).rejects.toMatchObject({ kind: 'forbidden' })
    await expect(listUsers(fake)).rejects.toBeInstanceOf(AdminApiError)
  })
})

describe('setUserRole', () => {
  it('calls admin_set_role', async () => {
    const fake = createFakeSupabase({ rpc: { admin_set_role: () => ({}) } })
    await setUserRole(fake, 'u', 'admin')
    expect(fake.calls[0]).toEqual({ type: 'rpc', name: 'admin_set_role', args: { p_user: 'u', p_role: 'admin' } })
  })

  it('throws on error', async () => {
    const fake = createFakeSupabase({
      rpc: { admin_set_role: () => ({ error: { code: 'PT422', message: 'cannot_change_own_role' } }) },
    })
    await expect(setUserRole(fake, 'u', 'admin')).rejects.toMatchObject({
      kind: 'invalid',
      message: 'cannot_change_own_role',
    })
  })
})

describe('isBanned', () => {
  const now = new Date('2026-06-01T00:00:00Z')
  const user = (bannedUntil: string | null): AdminUser => ({ ...(row as unknown as AdminUser), bannedUntil })
  it('is false for null and past dates, true for future', () => {
    expect(isBanned(user(null), now)).toBe(false)
    expect(isBanned(user('2026-01-01T00:00:00Z'), now)).toBe(false)
    expect(isBanned(user('2027-01-01T00:00:00Z'), now)).toBe(true)
  })
})

describe('setUserBanned', () => {
  it('invokes the admin-users function with the action', async () => {
    const fake = createFakeSupabase({ functions: { 'admin-users': () => ({ data: { ok: true } }) } })
    await setUserBanned(fake, 'u1', true)
    await setUserBanned(fake, 'u1', false)
    expect(fake.calls).toEqual([
      { type: 'invoke', name: 'admin-users', args: { action: 'ban', userId: 'u1' } },
      { type: 'invoke', name: 'admin-users', args: { action: 'unban', userId: 'u1' } },
    ])
  })

  it('turns an HTTP error response into an AdminApiError', async () => {
    const error = Object.assign(new Error('Edge Function returned a non-2xx status code'), {
      name: 'FunctionsHttpError',
      context: new Response(JSON.stringify({ error: 'cannot_ban_self' }), { status: 422 }),
    })
    const fake = createFakeSupabase()
    fake.functions.invoke = (async () => ({ data: null, error })) as typeof fake.functions.invoke
    await expect(setUserBanned(fake, 'u1', true)).rejects.toMatchObject({ kind: 'invalid', message: 'cannot_ban_self' })
    const forbidden = Object.assign(new Error('x'), { context: new Response('{"error":"forbidden"}', { status: 403 }) })
    fake.functions.invoke = (async () => ({ data: null, error: forbidden })) as typeof fake.functions.invoke
    await expect(setUserBanned(fake, 'u1', true)).rejects.toMatchObject({ kind: 'forbidden', message: 'forbidden' })
  })

  it('reports a failed fetch as a network error', async () => {
    const fake = createFakeSupabase()
    fake.functions.invoke = (async () => ({
      data: null,
      error: Object.assign(new Error('Failed to send a request to the Edge Function'), { name: 'FunctionsFetchError' }),
    })) as typeof fake.functions.invoke
    await expect(setUserBanned(fake, 'u1', true)).rejects.toMatchObject({ kind: 'network' })
  })
})
