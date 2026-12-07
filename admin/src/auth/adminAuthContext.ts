import type { SupabaseClient } from '@supabase/supabase-js'
import { createContext, use } from 'react'

/**
 * Where the admin sign-in stands. Only teachers and admins reach `ready`;
 * a signed-in learner (or an account without a profile) gets `no-access`.
 */
export type AdminAuthState =
  | { status: 'unconfigured' }
  | { status: 'loading' }
  | { status: 'signed-out' }
  | { status: 'no-access'; email: string }
  /** Signed in, but the profile (role) could not be read: network or server error. */
  | { status: 'error' }
  | { status: 'ready'; client: SupabaseClient; userId: string; email: string; role: 'teacher' | 'admin' }

export type AdminAuthActions = {
  /** Goes to Google's page; on return, the user is signed in. */
  signInWithGoogle(): Promise<void>
  /** Sends an email with a passwordless sign-in link. */
  sendEmailLink(email: string): Promise<void>
  signOut(): Promise<void>
  /** Reads the session and the role again (after `error`). */
  retry(): Promise<void>
}

export type AdminAuthValue = AdminAuthState & AdminAuthActions

export const AdminAuthContext = createContext<AdminAuthValue | null>(null)

export function useAdminAuth(): AdminAuthValue {
  const value = use(AdminAuthContext)
  if (!value) throw new Error('useAdminAuth must be used inside <AdminAuthProvider>')
  return value
}
