import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CourseContent, LessonContent } from '../../../../../src/features/content/course.ts'
import { appendImported, fingerprintOf, listRecords, loadRecord, removeRecords, reviewKey, saveRecord, type ImportRecord } from './importRecord.ts'

const record = (): ImportRecord => ({
  fingerprint: fingerprintOf({ name: 'a.pdf', size: 10 }, 5),
  outline: { chapters: [], skipped: [], pageCount: 5 },
  built: {},
  chapters: {},
  review: [],
  seen: [],
})
const lesson = (id: string): LessonContent => ({ id, title: { vi: id }, words: [], grammar: [], sentences: [], dialogue: null, questions: [] })
const course = (): CourseContent => ({
  title: { vi: 'C' },
  description: { vi: '' },
  level: null,
  chapters: [{ id: 'old', title: { vi: 'Old' }, lessons: [lesson('l0')] }],
})
const item = (lessonId: string) => ({ lessonId, kind: 'truncated' as const, detail: 'x' })

afterEach(() => {
  localStorage.clear()
  vi.restoreAllMocks()
})

describe('import record storage', () => {
  it('reads a record saved before `seen` existed', () => {
    const { seen: _seen, ...old } = record()
    localStorage.setItem(`vividhanzi-admin:pdf-import:c1:${old.fingerprint}`, JSON.stringify(old))
    expect(loadRecord('c1', old.fingerprint)?.seen).toEqual([])
    expect(listRecords('c1')[0]?.seen).toEqual([])
  })

  it('builds the review key', () => expect(reviewKey({ lessonId: 'l1', kind: 'truncated', detail: 'x' })).toBe('l1:truncated:x'))

  it('builds the fingerprint', () => expect(fingerprintOf({ name: 'a.pdf', size: 10 }, 5)).toBe('a.pdf:10:5'))

  it('round-trips and returns null for missing, broken or wrong-shaped data', () => {
    expect(loadRecord('c1', record().fingerprint)).toBeNull()
    saveRecord('c1', record())
    expect(loadRecord('c1', record().fingerprint)).toEqual(record())
    for (const bad of ['{nope', 'null', '[]', '{"fingerprint":1}', JSON.stringify({ ...record(), built: null }), JSON.stringify({ ...record(), outline: {} })]) {
      localStorage.setItem(`vividhanzi-admin:pdf-import:c1:${record().fingerprint}`, bad)
      expect(loadRecord('c1', record().fingerprint)).toBeNull()
    }
  })

  it('keeps one record per file of the same course', () => {
    const a = record()
    const b = { ...record(), fingerprint: fingerprintOf({ name: 'b.pdf', size: 20 }, 7), built: { k: 'l1' } }
    saveRecord('c1', a)
    saveRecord('c1', b)
    saveRecord('c2', { ...a, built: { other: 'x' } })
    expect(loadRecord('c1', a.fingerprint)).toEqual(a)
    expect(loadRecord('c1', b.fingerprint)).toEqual(b)
    expect(listRecords('c1')).toHaveLength(2)
    expect(listRecords('c1')).toEqual(expect.arrayContaining([a, b]))
    expect(listRecords('c3')).toEqual([])
  })

  it('does not throw when storage fails', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    expect(() => saveRecord('c1', record())).not.toThrow()
  })
})

describe('appendImported', () => {
  it('creates chapters at the end, reuses them, and leaves existing content alone', () => {
    const before = course()
    let r = record()
    let c = before
    ;({ course: c, record: r } = appendImported(c, r, { key: 'kA', title: 'A' }, lesson('a1'), 'ka1', [item('a1')]))
    ;({ course: c, record: r } = appendImported(c, r, { key: 'kA', title: 'A' }, lesson('a2'), 'ka2', [item('a2')]))
    ;({ course: c, record: r } = appendImported(c, r, { key: 'kB', title: 'B' }, lesson('b1'), 'kb1', []))
    expect(c.chapters).toHaveLength(3)
    expect(c.chapters[0]).toEqual(before.chapters[0])
    expect(c.chapters[1]).toMatchObject({ id: r.chapters.kA, title: { vi: 'A' } })
    expect(c.chapters[1]!.lessons.map((l) => l.id)).toEqual(['a1', 'a2'])
    expect(c.chapters[2]!.lessons.map((l) => l.id)).toEqual(['b1'])
    expect(r.built).toEqual({ ka1: 'a1', ka2: 'a2', kb1: 'b1' })
    expect(r.review).toEqual([item('a1'), item('a2')])
    expect(before.chapters).toHaveLength(1)
  })

  it('makes a new chapter when the recorded one was deleted', () => {
    const r0 = { ...record(), chapters: { kA: 'gone' } }
    const { course: c, record: r } = appendImported(course(), r0, { key: 'kA', title: 'A' }, lesson('a1'), 'ka1', [])
    expect(c.chapters).toHaveLength(2)
    expect(r.chapters.kA).toBe(c.chapters[1]!.id)
    expect(r.chapters.kA).not.toBe('gone')
  })
})

describe('appendImported keeps the book order', () => {
  it('places chapters and lessons by the outline, whatever order they were built in', () => {
    const outline = {
      pageCount: 50,
      skipped: [],
      chapters: [
        { key: 'A', title: 'A', lessons: [{ key: 'a1', title: 'a1', from: 1, to: 2, selected: true }, { key: 'a2', title: 'a2', from: 3, to: 4, selected: true }] },
        { key: 'B', title: 'B', lessons: [{ key: 'b1', title: 'b1', from: 5, to: 6, selected: true }] },
      ],
    }
    let r: ImportRecord = { ...record(), outline }
    let c = course()
    for (const [ch, key, id] of [['B', 'b1', 'L-b1'], ['A', 'a2', 'L-a2'], ['A', 'a1', 'L-a1']] as const) {
      const next = appendImported(c, r, { key: ch, title: ch }, lesson(id), key, [])
      c = next.course
      r = next.record
    }
    expect(c.chapters.map((x) => x.title.vi)).toEqual(['Old', 'A', 'B'])
    expect(c.chapters[1]!.lessons.map((l) => l.id)).toEqual(['L-a1', 'L-a2'])
  })
})

describe('removeRecords', () => {
  it('removes the records of one content only', () => {
    saveRecord('c1', record())
    saveRecord('c2', record())
    removeRecords('c1')
    expect(listRecords('c1')).toEqual([])
    expect(listRecords('c2')).toHaveLength(1)
    localStorage.clear()
  })
})
