import type { AdminAuthState } from '../auth/adminAuthContext.ts'

/** Never published: nothing live and no revision kept from an earlier publish. */
export const isNeverPublished = (result: { published: unknown | null; revisions: unknown[] }) => result.published === null && result.revisions.length === 0

/** Only the author or an admin may delete, and only a never-published draft. */
export const canDeleteDraft = (neverPublished: boolean, auth: AdminAuthState, authorId: string | null) =>
  neverPublished && auth.status === 'ready' && (auth.role === 'admin' || authorId === auth.userId)
