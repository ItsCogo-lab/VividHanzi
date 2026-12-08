import { describe, expect, it } from 'vitest'
import type { CourseContent, LessonContent } from '../content/course.ts'
import {
  activeCourseSlug,
  continueLesson,
  lessonAfter,
  lessonStatus,
  placementChunks,
  placementPassedChapters,
  sortCourses,
} from './path.ts'
import type { CourseState } from './progress.ts'

const lesson = (id: string): LessonContent => ({
  id,
  title: { vi: id },
  words: [],
  grammar: [],
  sentences: [],
  dialogue: null,
  questions: [],
})
const course = (chapters: string[][], level: number | null = null): CourseContent => ({
  title: { vi: 't' },
  description: { vi: '' },
  level,
  chapters: chapters.map((ids, i) => ({ id: `c${i + 1}`, title: { vi: `c${i + 1}` }, lessons: ids.map(lesson) })),
})
const c = course([['l1', 'l2'], ['l3', 'l4']])
const doneAt = (at = '2026-01-01') => ({ status: 'done' as const, at, score: 80 })
const state = (...ids: string[]): CourseState => ({ lessons: Object.fromEntries(ids.map((id) => [id, doneAt()])) })
const statuses = (s?: CourseState) => ['l1', 'l2', 'l3', 'l4'].map((id) => lessonStatus(c, s, id))

describe('lessonStatus', () => {
  it('opens the first lesson without state', () => {
    expect(statuses(undefined)).toEqual(['open', 'locked', 'locked', 'locked'])
  })
  it('opens the lesson after a done one', () => {
    expect(statuses(state('l1'))).toEqual(['done', 'open', 'locked', 'locked'])
  })
  it('opens lessons before a later done one', () => {
    expect(statuses(state('l3'))).toEqual(['open', 'open', 'done', 'open'])
  })
  it('ignores unknown done ids', () => {
    expect(statuses(state('zz'))).toEqual(['open', 'locked', 'locked', 'locked'])
  })
})

describe('continueLesson', () => {
  const current = (lessonId: string) => ({ lessonId, step: 0, seed: 1, fingerprint: 'f', firstTry: { correct: 0, graded: 0 }, updatedAt: '2026-01-02' })
  it('starts at the first lesson', () => {
    expect(continueLesson(c, undefined)?.id).toBe('l1')
  })
  it('uses current while not done', () => {
    expect(continueLesson(c, { lessons: {}, current: current('l2') })?.id).toBe('l2')
  })
  it('skips a current that is done', () => {
    expect(continueLesson(c, { ...state('l1'), current: current('l1') })?.id).toBe('l2')
  })
  it('ignores an unknown current', () => {
    expect(continueLesson(c, { lessons: {}, current: current('zz') })?.id).toBe('l1')
  })
  it('returns undefined when all are done', () => {
    expect(continueLesson(c, state('l1', 'l2', 'l3', 'l4'))).toBeUndefined()
  })
})

describe('lessonAfter', () => {
  it('goes across chapters and ends', () => {
    expect(lessonAfter(c, 'l2')?.id).toBe('l3')
    expect(lessonAfter(c, 'l4')).toBeUndefined()
  })
})

describe('sortCourses', () => {
  it('sorts by level with null last', () => {
    const items = [2, null, 1].map((level) => ({ course: course([], level) }))
    expect(sortCourses(items).map((i) => i.course.level)).toEqual([1, 2, null])
  })
})

describe('activeCourseSlug', () => {
  it('picks the latest activity among the slugs', () => {
    const p = {
      a: { lessons: { x: doneAt('2026-01-05') } },
      b: { lessons: {}, current: { lessonId: 'y', step: 0, seed: 1, fingerprint: 'f', firstTry: { correct: 0, graded: 0 }, updatedAt: '2026-02-01' } },
      z: { lessons: { x: doneAt('2026-03-01') } },
    }
    expect(activeCourseSlug(p, ['a', 'b'])).toBe('b')
    expect(activeCourseSlug({ ...p, a: { lessons: { x: doneAt('2026-04-01') } } }, ['a', 'b'])).toBe('a')
  })
  it('counts an empty state over no state', () => {
    expect(activeCourseSlug({ a: { lessons: {} } }, ['q', 'a'])).toBe('a')
  })
  it('is undefined without state', () => {
    expect(activeCourseSlug({}, ['a'])).toBeUndefined()
  })
})

describe('placementChunks', () => {
  it('splits 15 across 2 chapters', () => {
    const chunks = placementChunks(c)
    expect(chunks.map((k) => k.count)).toEqual([7, 7])
    expect(chunks.map((k) => k.lesson.id)).toEqual(['l1', 'l3'])
    expect(chunks.map((k) => k.chapterIndex)).toEqual([0, 1])
  })
  it('takes 5 chunks of 3 from 6 chapters', () => {
    const six = course(['a', 'b', 'c', 'd', 'e', 'f'].map((x) => [x]))
    expect(placementChunks(six).map((k) => k.count)).toEqual([3, 3, 3, 3, 3])
  })
  it('takes 4 chunks of 3 from 4 chapters', () => {
    const four = course(['a', 'b', 'c', 'd'].map((x) => [x]))
    expect(placementChunks(four).map((k) => k.count)).toEqual([3, 3, 3, 3])
  })
  it('skips chapters without lessons', () => {
    const chunks = placementChunks(course([[], ['a'], ['b']]))
    expect(chunks.map((k) => [k.chapterIndex, k.count])).toEqual([[1, 7], [2, 7]])
  })
})

describe('placementPassedChapters', () => {
  it('counts leading chunks with under 40% wrong', () => {
    expect(placementPassedChapters([{ correct: 7, graded: 7 }, { correct: 4, graded: 7 }])).toBe(1)
    expect(placementPassedChapters([{ correct: 5, graded: 7 }, { correct: 7, graded: 7 }])).toBe(2)
    expect(placementPassedChapters([])).toBe(0)
    expect(placementPassedChapters([{ correct: 0, graded: 0 }, { correct: 7, graded: 7 }])).toBe(0)
  })
})
