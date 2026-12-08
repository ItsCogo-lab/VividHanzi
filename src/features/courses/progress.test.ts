import { describe, expect, it } from 'vitest'
import { memoryStorage } from '../../test/memoryStorage.ts'
import { mergeSnapshots, normalizeSnapshot, readSnapshot } from '../sync/snapshot.ts'
import {
  clearCurrent,
  COURSES_STORAGE_KEY,
  loadCourseProgress,
  markLessonDone,
  markLessonsDone,
  mergeCourseProgress,
  saveCourseProgress,
  setCurrent,
  startCourse,
  type CourseProgress,
  type CurrentLesson,
} from './progress.ts'

const cur = (lessonId: string, updatedAt: string): CurrentLesson => ({
  lessonId,
  step: 2,
  seed: 7,
  fingerprint: 'f',
  firstTry: { correct: 1, graded: 2 },
  updatedAt,
})
const done = (at: string, score: number) => ({ status: 'done' as const, at, score })

describe('load/save', () => {
  it('round-trips', () => {
    const storage = memoryStorage()
    const p: CourseProgress = { hsk1: { lessons: { a: done('2026-01-01', 80) }, current: cur('b', '2026-01-02') } }
    saveCourseProgress(p, storage)
    expect(loadCourseProgress(storage)).toEqual(p)
  })

  it('discards malformed parts', () => {
    const storage = memoryStorage()
    storage.setItem(
      COURSES_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        courses: {
          ok: { lessons: { a: done('x', 1), bad: { status: 'done' } }, current: { lessonId: 1 } },
          broken: 5,
        },
      }),
    )
    expect(loadCourseProgress(storage)).toEqual({ ok: { lessons: { a: done('x', 1) } } })
  })

  it('a saved position without first-try results is treated as missing', () => {
    const storage = memoryStorage()
    const { firstTry: _unused, ...old } = cur('b', '2026-01-02')
    storage.setItem(COURSES_STORAGE_KEY, JSON.stringify({ version: 1, courses: { c: { lessons: {}, current: old } } }))
    expect(loadCourseProgress(storage)).toEqual({ c: { lessons: {} } })
  })

  it('empty on junk or wrong version', () => {
    const storage = memoryStorage({ [COURSES_STORAGE_KEY]: '{"version":9,"courses":{}}' })
    expect(loadCourseProgress(storage)).toEqual({})
  })
})

describe('mergeCourseProgress', () => {
  it('done on either side stays done; later at, higher score', () => {
    const a: CourseProgress = { c: { lessons: { x: done('2026-01-01', 90), y: done('2026-01-01', 50) } } }
    const b: CourseProgress = { c: { lessons: { x: done('2026-02-01', 70), z: done('2026-03-01', 60) } } }
    expect(mergeCourseProgress(a, b).c?.lessons).toEqual({
      x: done('2026-02-01', 90),
      y: done('2026-01-01', 50),
      z: done('2026-03-01', 60),
    })
  })

  it('keeps the current with the later updatedAt', () => {
    const a: CourseProgress = { c: { lessons: {}, current: cur('a', '2026-01-01') } }
    const b: CourseProgress = { c: { lessons: {}, current: cur('b', '2026-02-01') } }
    expect(mergeCourseProgress(a, b).c?.current?.lessonId).toBe('b')
    expect(mergeCourseProgress(b, a).c?.current?.lessonId).toBe('b')
    expect(mergeCourseProgress(a, { c: { lessons: {} } }).c?.current?.lessonId).toBe('a')
  })
})

describe('markLessonDone', () => {
  it('keeps the old at and the best score, clears current for that lesson', () => {
    let p = setCurrent({}, 'c', cur('x', '2026-01-01'))
    p = markLessonDone(p, 'c', 'x', 60, new Date('2026-01-05T00:00:00Z'))
    expect(p.c?.current).toBeUndefined()
    p = markLessonDone(p, 'c', 'x', 40, new Date('2026-02-05T00:00:00Z'))
    expect(p.c?.lessons.x).toEqual(done('2026-01-05T00:00:00.000Z', 60))
    p = markLessonDone(p, 'c', 'x', 95, new Date('2026-03-05T00:00:00Z'))
    expect(p.c?.lessons.x).toEqual(done('2026-01-05T00:00:00.000Z', 95))
  })

  it('keeps current of another lesson; clearCurrent removes it', () => {
    let p = setCurrent({}, 'c', cur('y', '2026-01-01'))
    p = markLessonDone(p, 'c', 'x', 60, new Date())
    expect(p.c?.current?.lessonId).toBe('y')
    expect(clearCurrent(p, 'c').c?.current).toBeUndefined()
  })
})

describe('markLessonsDone', () => {
  const now = new Date('2026-01-05T00:00:00Z')
  it('marks several ids and keeps the higher score', () => {
    let p = markLessonDone({}, 'c', 'a', 90, new Date('2026-01-01T00:00:00Z'))
    p = markLessonsDone(p, 'c', ['a', 'b'], 70, now)
    expect(p.c?.lessons.a).toEqual(done('2026-01-01T00:00:00.000Z', 90))
    expect(p.c?.lessons.b).toEqual(done('2026-01-05T00:00:00.000Z', 70))
  })
  it('keeps an unrelated current, clears one that was marked', () => {
    const p = setCurrent({}, 'c', cur('y', '2026-01-01'))
    expect(markLessonsDone(p, 'c', ['a'], 70, now).c?.current?.lessonId).toBe('y')
    expect(markLessonsDone(p, 'c', ['a', 'y'], 70, now).c?.current).toBeUndefined()
  })
})

describe('startCourse', () => {
  it('adds an empty state once and never overwrites', () => {
    const p = startCourse({}, 'c')
    expect(p).toEqual({ c: { lessons: {} } })
    const q: CourseProgress = { c: { lessons: { x: done('2026-01-01', 50) } } }
    expect(startCourse(q, 'c')).toBe(q)
  })
})

describe('snapshot', () => {
  it('goes through mergeSnapshots and normalizeSnapshot', () => {
    const a = memoryStorage()
    const b = memoryStorage()
    saveCourseProgress({ c: { lessons: { x: done('2026-01-01', 50) } } }, a)
    saveCourseProgress({ c: { lessons: { y: done('2026-01-01', 70) } } }, b)
    const merged = mergeSnapshots(readSnapshot(a), readSnapshot(b))
    const storage = memoryStorage()
    storage.setItem(COURSES_STORAGE_KEY, JSON.stringify(merged[COURSES_STORAGE_KEY]))
    expect(Object.keys(loadCourseProgress(storage).c?.lessons ?? {}).sort()).toEqual(['x', 'y'])
    expect(normalizeSnapshot(merged)[COURSES_STORAGE_KEY]).toEqual(merged[COURSES_STORAGE_KEY])
  })
})
