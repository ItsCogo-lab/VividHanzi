import { describe, expect, it } from 'vitest'
import { recordAnswer, createEmptyProgress } from '../../../src/features/progress/progress.ts'
import { PROGRESS_STORAGE_KEY } from '../../../src/features/progress/storage.ts'
import { createFakeSupabase } from '../test/fakeSupabase.ts'
import { loadUserProfile, loadUserSnapshot, summarizeSnapshot } from './userData.ts'

const now = new Date(2026, 9, 11, 10, 0)
const describeItem = () => ({ hanzi: '你好', pinyin: 'nǐ hǎo', meaning: 'hello' })

describe('summarizeSnapshot', () => {
  it('summarizes the progress in the snapshot', () => {
    const progress = recordAnswer(createEmptyProgress(), 'word:你好', true, now, { meaning: true })
    const summary = summarizeSnapshot({ [PROGRESS_STORAGE_KEY]: { version: 1, ...progress } }, describeItem, now)
    expect(summary).toContain('# My Chinese study data')
    expect(summary).toContain('你好')
  })

  it('does not throw on an empty snapshot', () => {
    expect(summarizeSnapshot({}, () => undefined, now)).toContain('# My Chinese study data')
  })
})

describe('loadUserSnapshot', () => {
  it('is null when the user has no synced data', async () => {
    const fake = createFakeSupabase({ tables: { user_data: [] } })
    expect(await loadUserSnapshot(fake, 'u1')).toBeNull()
  })

  it('reads and parses the row', async () => {
    const fake = createFakeSupabase({
      tables: { user_data: [{ user_id: 'u1', data: { [PROGRESS_STORAGE_KEY]: { x: 1 }, junk: 1 }, updated_at: '2026-02-03T00:00:00Z' }] },
    })
    expect(await loadUserSnapshot(fake, 'u1')).toEqual({
      snapshot: { [PROGRESS_STORAGE_KEY]: { x: 1 } },
      updatedAt: '2026-02-03T00:00:00Z',
    })
  })

  it('throws an AdminApiError when the read fails', async () => {
    const fake = createFakeSupabase({ tableErrors: { user_data: { code: '42501', message: 'forbidden' } } })
    await expect(loadUserSnapshot(fake, 'u1')).rejects.toMatchObject({ kind: 'forbidden' })
  })
})

describe('loadUserProfile', () => {
  it('reads email and role, or null when missing', async () => {
    const fake = createFakeSupabase({
      tables: { profiles: [{ id: 'u1', email: 'a@b.c', display_name: null, role: 'teacher' }] },
    })
    expect(await loadUserProfile(fake, 'u1')).toEqual({ email: 'a@b.c', role: 'teacher' })
    expect(await loadUserProfile(fake, 'nope')).toBeNull()
  })
})
