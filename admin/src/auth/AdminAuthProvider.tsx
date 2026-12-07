import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { getSupabaseConfig, loadSupabaseClient } from '../../../src/features/account/supabase.ts'
import { AdminAuthContext, type AdminAuthState, type AdminAuthValue } from './adminAuthContext.ts'
import { isRole } from './roles.ts'

const DEFAULT_CONFIG = getSupabaseConfig()

type AdminAuthProviderProps = {
  /**
   * `undefined`: load the client for the project in `.env.*` (the real app).
   * `null`: no project configured. A client: use it as is (tests).
   */
  client: SupabaseClient | null | undefined
  children: ReactNode
}

/** The signed-in staff member and their role, read from `public.profiles`. */
export function AdminAuthProvider({ client: clientProp, children }: AdminAuthProviderProps) {
  const [loadedClient, setLoadedClient] = useState<SupabaseClient | null>(null)
  const client = clientProp ?? loadedClient
  const [state, setState] = useState<AdminAuthState>(() =>
    clientProp === null || (clientProp === undefined && !DEFAULT_CONFIG)
      ? { status: 'unconfigured' }
      : { status: 'loading' },
  )

  // The real app: load supabase-js only when a project is configured
  useEffect(() => {
    if (clientProp !== undefined || !DEFAULT_CONFIG) return
    let cancelled = false
    loadSupabaseClient(DEFAULT_CONFIG)
      .then((loaded) => {
        if (!cancelled) setLoadedClient(loaded)
      })
      .catch((error: unknown) => {
        console.error('Could not load Supabase', error)
        if (!cancelled) setState({ status: 'unconfigured' })
      })
    return () => {
      cancelled = true
    }
  }, [clientProp])

  // Bumped by retry(): starts over from the current session
  const [attempt, setAttempt] = useState(0)

  // Follow the session; on each new user, read their role
  useEffect(() => {
    if (!client) return
    let cancelled = false
    // undefined until the first session is known
    let currentUserId: string | null | undefined
    let request = 0

    const apply = async (session: Session | null) => {
      const user = session?.user ?? null
      // Token refreshes report the same user again: the role is already known
      if (cancelled || (user?.id ?? null) === currentUserId) return
      currentUserId = user?.id ?? null
      const thisRequest = ++request
      if (!user) {
        setState({ status: 'signed-out' })
        return
      }
      removeAuthCodeFromUrl()
      const email = user.email ?? ''
      setState({ status: 'loading' })
      let result: { data: unknown; error: unknown }
      try {
        result = await client.from('profiles').select('role').eq('id', user.id).maybeSingle()
      } catch (thrown) {
        result = { data: null, error: thrown }
      }
      if (cancelled || thisRequest !== request) return
      const { data, error } = result
      if (error) {
        // Not "no access": the role is unknown. The next auth event (or retry) reads it again.
        console.error('Could not read the profile', error)
        currentUserId = undefined
        setState({ status: 'error' })
        return
      }
      const role: unknown = (data as { role?: unknown } | null)?.role
      if (isRole(role) && role !== 'user') {
        setState({ status: 'ready', client, userId: user.id, email, role })
      } else {
        setState({ status: 'no-access', email })
      }
    }

    const { data } = client.auth.onAuthStateChange((_event, session) => {
      // Not awaited inside the callback: supabase-js holds a lock while it runs
      setTimeout(() => void apply(session), 0)
    })
    client.auth
      .getSession()
      .then(({ data: { session } }) => {
        if (!cancelled) void apply(session)
      })
      .catch(() => {
        if (!cancelled) setState({ status: 'signed-out' })
      })
    return () => {
      cancelled = true
      data.subscription.unsubscribe()
    }
  }, [client, attempt])

  const value = useMemo<AdminAuthValue>(
    () => ({
      ...state,
      signInWithGoogle: async () => {
        if (!client) return
        const { error } = await client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: homeUrl() } })
        if (error) throw error
      },
      sendEmailLink: async (email) => {
        if (!client) return
        const { error } = await client.auth.signInWithOtp({ email, options: { emailRedirectTo: homeUrl() } })
        if (error) throw error
      },
      signOut: async () => {
        if (!client) return
        const { error } = await client.auth.signOut()
        if (error) throw error
      },
      retry: async () => {
        setState({ status: 'loading' })
        setAttempt((previous) => previous + 1)
      },
    }),
    [state, client],
  )

  return <AdminAuthContext value={value}>{children}</AdminAuthContext>
}

/** Where the user lands after signing in: the admin home page. */
function homeUrl(): string {
  return window.location.origin + '/'
}

/** Removes the one-time ?code= left by sign-in, so it doesn't stay in the address bar. */
function removeAuthCodeFromUrl() {
  const url = new URL(window.location.href)
  if (!url.searchParams.has('code')) return
  url.searchParams.delete('code')
  window.history.replaceState(window.history.state, '', url)
}
