import { act, renderHook } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { loadRecord, reviewKey, saveRecord, type ImportRecord } from './importRecord.ts'
import { useImportReviews } from './useImportReviews.ts'

const a = { lessonId: 'l1', kind: 'truncated' as const, detail: 'a' }
const b = { lessonId: 'l1', kind: 'truncated' as const, detail: 'b' }
const record: ImportRecord = { fingerprint: 'f', outline: { chapters: [], skipped: [], pageCount: 1 }, built: {}, chapters: {}, review: [a, b], seen: [] }

afterEach(() => localStorage.clear())

it('toggles against the latest stored record, keeping writes made after render', () => {
  saveRecord('c1', record)
  const { result } = renderHook(() => useImportReviews('c1'))
  expect(result.current.reviews).toEqual([a, b])
  saveRecord('c1', { ...record, seen: [reviewKey(b)] }) // written elsewhere after render
  act(() => result.current.toggleSeen(a))
  expect(loadRecord('c1', 'f')!.seen).toEqual([reviewKey(b), reviewKey(a)])
  expect([...result.current.seen]).toEqual([reviewKey(b), reviewKey(a)])
  act(() => result.current.toggleSeen(a))
  expect(loadRecord('c1', 'f')!.seen).toEqual([reviewKey(b)])
})
