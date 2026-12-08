import { describe, expect, it } from 'vitest'
import { emptyCourse } from '../../../../src/features/content/course.ts'
import {
  addChapter,
  addLesson,
  moveChapter,
  moveLesson,
  publishedLessonIds,
  removeChapter,
  removeLesson,
  renameChapter,
  updateLesson,
} from './courseEdits.ts'

function sample() {
  let c = addChapter(addChapter(emptyCourse()))
  const [a, b] = c.chapters.map((x) => x.id) as [string, string]
  c = addLesson(addLesson(addLesson(c, a), a), b)
  return { c, a, b }
}
const titles = (c: ReturnType<typeof sample>['c']) => c.chapters.map((x) => x.lessons.map((l) => l.id))

describe('courseEdits', () => {
  it('adds, renames, moves and removes chapters', () => {
    const { c, a, b } = sample()
    expect(new Set([a, b, ...c.chapters.flatMap((x) => x.lessons.map((l) => l.id))]).size).toBe(5)
    const renamed = renameChapter(renameChapter(c, a, 'vi', 'Một'), a, 'en', 'One')
    expect(renamed.chapters[0]!.title).toEqual({ vi: 'Một', en: 'One' })
    expect(renameChapter(renamed, a, 'en', '').chapters[0]!.title).toEqual({ vi: 'Một' })
    expect(moveChapter(c, a, 1).chapters.map((x) => x.id)).toEqual([b, a])
    expect(moveChapter(c, a, -1)).toEqual(c)
    const empty = addChapter(c)
    expect(removeChapter(empty, empty.chapters[2]!.id).chapters).toHaveLength(2)
  })

  it('refuses to remove a chapter with lessons', () => {
    const { c, a } = sample()
    expect(removeChapter(c, a)).toBe(c)
  })

  it('adds an empty lesson in the parser key order', () => {
    const { c } = sample()
    expect(Object.keys(c.chapters[0]!.lessons[0]!)).toEqual(['id', 'title', 'words', 'grammar', 'sentences', 'dialogue', 'questions'])
    expect(c.chapters[0]!.lessons[0]).toMatchObject({ title: { vi: '' }, dialogue: null, words: [] })
  })

  it('moves a lesson across chapter edges', () => {
    const { c } = sample()
    const [[l1, l2], [l3]] = titles(c) as [string[], string[]]
    expect(titles(moveLesson(c, l1!, 1))).toEqual([[l2, l1], [l3]])
    expect(titles(moveLesson(c, l2!, 1))).toEqual([[l1], [l2, l3]])
    expect(titles(moveLesson(c, l3!, -1))).toEqual([[l1, l2, l3], []])
    expect(moveLesson(c, l1!, -1)).toBe(c)
    expect(moveLesson(c, l3!, 1)).toBe(c)
  })

  it('removes and updates lessons, and lists published ids', () => {
    const { c } = sample()
    const lesson = c.chapters[0]!.lessons[0]!
    expect(removeLesson(c, lesson.id).chapters[0]!.lessons).toHaveLength(1)
    expect(updateLesson(c, { ...lesson, title: { vi: 'X' } }).chapters[0]!.lessons[0]!.title.vi).toBe('X')
    expect([...publishedLessonIds(c)].sort()).toEqual(c.chapters.flatMap((x) => x.lessons.map((l) => l.id)).sort())
    expect(publishedLessonIds(null).size).toBe(0)
  })
})
