import { describe, expect, it } from 'vitest'
import type { AdminAuthState } from '../auth/adminAuthContext.ts'
import { canDeleteDraft, isNeverPublished } from './deleteDraft.ts'

const as = (role: 'teacher' | 'admin'): AdminAuthState => ({ status: 'ready', client: {} as never, userId: 'me', email: 'a@b.c', role })

describe('isNeverPublished', () => {
  it('is true only with nothing live and no revisions', () => {
    expect(isNeverPublished({ published: null, revisions: [] })).toBe(true)
    expect(isNeverPublished({ published: {}, revisions: [{}] })).toBe(false)
    expect(isNeverPublished({ published: null, revisions: [{}] })).toBe(false) // archived
  })
})

describe('canDeleteDraft', () => {
  it('lets the author and admins delete a never-published draft', () => {
    expect(canDeleteDraft(true, as('teacher'), 'me')).toBe(true)
    expect(canDeleteDraft(true, as('admin'), 'other')).toBe(true)
  })
  it('refuses another teacher, published content and a signed-out user', () => {
    expect(canDeleteDraft(true, as('teacher'), 'other')).toBe(false)
    expect(canDeleteDraft(false, as('admin'), 'me')).toBe(false)
    expect(canDeleteDraft(true, { status: 'signed-out' }, 'me')).toBe(false)
  })
})
