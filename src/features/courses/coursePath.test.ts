import { describe, expect, it } from 'vitest'
import type { CourseContent, LessonContent } from '../content/course.ts'
import { courseProgress, groupParts } from './coursePath.ts'
import type { CourseState } from './progress.ts'

const lesson = (id: string, title = id): LessonContent => ({
  id,
  title: { vi: title, en: `${title} en` },
  words: [],
  grammar: [],
  sentences: [],
  dialogue: null,
  questions: [],
})
const parts = (id: string, n: number) =>
  Array.from({ length: n }, (_, k) => ({
    ...lesson(`${id}~${k + 1}`),
    title: { vi: `Bài ${id} · Phần ${k + 1}/${n}`, en: `Lesson ${id} · Part ${k + 1}/${n}` },
  }))
const chapter = (...lessons: LessonContent[]) => ({ id: 'c', title: { vi: 'c' }, lessons })
const course = (...chapters: ReturnType<typeof chapter>[]): CourseContent => ({
  title: { vi: 't' },
  description: { vi: '' },
  level: 1,
  chapters,
})
const done = (...ids: string[]): CourseState => ({
  lessons: Object.fromEntries(ids.map((id) => [id, { status: 'done' as const, at: '2026-01-01', score: 80 }])),
})

describe('groupParts', () => {
  it('groups parts under their lesson with the suffix removed', () => {
    const groups = groupParts(chapter(...parts('a', 3)))
    expect(groups).toHaveLength(1)
    expect(groups[0]!.id).toBe('a')
    expect(groups[0]!.title).toEqual({ vi: 'Bài a', en: 'Lesson a' })
    expect(groups[0]!.parts.map((p) => p.id)).toEqual(['a~1', 'a~2', 'a~3'])
  })
  it('keeps a plain lesson as a group of one', () => {
    const groups = groupParts(chapter(lesson('l1', 'Xin chào')))
    expect(groups.map((g) => [g.id, g.title, g.parts.length])).toEqual([['l1', { vi: 'Xin chào', en: 'Xin chào en' }, 1]])
  })
  it('handles a mix in order', () => {
    const groups = groupParts(chapter(lesson('l1'), ...parts('a', 2), lesson('l2')))
    expect(groups.map((g) => g.id)).toEqual(['l1', 'a', 'l2'])
  })
})

describe('courseProgress', () => {
  const c = course(chapter(lesson('l1'), ...parts('a', 2)), chapter(lesson('l2')))
  it('counts groups whose parts are all done', () => {
    expect(courseProgress(c, undefined)).toEqual({ done: 0, total: 3 })
    expect(courseProgress(c, done('l1', 'a~1'))).toEqual({ done: 1, total: 3 })
    expect(courseProgress(c, done('l1', 'a~1', 'a~2'))).toEqual({ done: 2, total: 3 })
    expect(courseProgress(c, done('l1', 'a~1', 'a~2', 'l2'))).toEqual({ done: 3, total: 3 })
  })
})
