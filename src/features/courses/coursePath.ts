import type { CourseContent, CourseChapter, LessonContent } from '../content/course.ts'
import type { LocalizedText } from '../content/types.ts'
import type { CourseState } from './progress.ts'

export interface LessonGroup {
  id: string
  title: LocalizedText
  parts: LessonContent[]
}

const PART_SUFFIX = / · (?:Phần|Part) \d+\/\d+$/

/** Parts `<id>~k` back under `<id>`; a lesson without `~` is a group of one. */
export function groupParts(chapter: CourseChapter): LessonGroup[] {
  const groups: LessonGroup[] = []
  for (const lesson of chapter.lessons) {
    const id = lesson.id.split('~')[0]!
    const last = groups.at(-1)
    if (last?.id === id) last.parts.push(lesson)
    else groups.push({ id, title: lesson.title, parts: [lesson] })
  }
  for (const group of groups) {
    if (group.parts.length === 1 && group.parts[0]!.id === group.id) continue
    const { vi, en } = group.title
    group.title = { vi: vi.replace(PART_SUFFIX, ''), ...(en !== undefined ? { en: en.replace(PART_SUFFIX, '') } : {}) }
  }
  return groups
}

/** Lessons done, counting a lesson split into parts once all its parts are done. */
export function courseProgress(course: CourseContent, state: CourseState | undefined): { done: number; total: number } {
  const groups = course.chapters.flatMap(groupParts)
  return { done: groups.filter((g) => g.parts.every((p) => state?.lessons[p.id] !== undefined)).length, total: groups.length }
}
