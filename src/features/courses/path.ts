import type { CourseContent, LessonContent } from '../content/course.ts'
import type { CourseProgress, CourseState } from './progress.ts'

export type LessonStatus = 'done' | 'open' | 'locked'

export const PLACEMENT_QUESTIONS = 15
export const PLACEMENT_MIN_PER_CHAPTER = 3
export const PLACEMENT_MAX_WRONG = 0.4

export function courseLessons(course: CourseContent): LessonContent[] {
  return course.chapters.flatMap((chapter) => chapter.lessons)
}

/** Open when first, after a done lesson, or before a later done one (placement can skip ahead). */
export function lessonStatus(course: CourseContent, state: CourseState | undefined, lessonId: string): LessonStatus {
  const lessons = courseLessons(course)
  const isDone = (lesson: LessonContent | undefined) => lesson !== undefined && state?.lessons[lesson.id] !== undefined
  const index = lessons.findIndex((lesson) => lesson.id === lessonId)
  if (index < 0) return 'locked'
  if (isDone(lessons[index])) return 'done'
  return index === 0 || isDone(lessons[index - 1]) || lessons.slice(index + 1).some(isDone) ? 'open' : 'locked'
}

export function continueLesson(course: CourseContent, state: CourseState | undefined): LessonContent | undefined {
  const lessons = courseLessons(course)
  const saved = lessons.find((lesson) => lesson.id === state?.current?.lessonId)
  if (saved && lessonStatus(course, state, saved.id) !== 'done') return saved
  return lessons.find((lesson) => lessonStatus(course, state, lesson.id) === 'open')
}

export function lessonAfter(course: CourseContent, lessonId: string): LessonContent | undefined {
  const lessons = courseLessons(course)
  const index = lessons.findIndex((lesson) => lesson.id === lessonId)
  return index < 0 ? undefined : lessons[index + 1]
}

/** By level ascending, no level last; `sort` is stable so ties keep their order. */
export function sortCourses<T extends { course: CourseContent }>(courses: T[]): T[] {
  const rank = (item: T) => item.course.level ?? Infinity
  return [...courses].sort((a, b) => (rank(a) === rank(b) ? 0 : rank(a) < rank(b) ? -1 : 1))
}

/** The slug among `slugs` with the latest activity. A state with no activity still beats no state. */
export function activeCourseSlug(progress: CourseProgress, slugs: string[]): string | undefined {
  let best: string | undefined
  let bestAt = ''
  for (const slug of slugs) {
    const state = progress[slug]
    if (!state) continue
    const at = [state.current?.updatedAt ?? '', ...Object.values(state.lessons).map((lesson) => lesson.at)].reduce((a, b) => (a > b ? a : b))
    if (best === undefined || at > bestAt) {
      best = slug
      bestAt = at
    }
  }
  return best
}

export function placementChunks(course: CourseContent): { chapterIndex: number; lesson: LessonContent; count: number }[] {
  const withLessons = course.chapters.flatMap((chapter, chapterIndex) =>
    chapter.lessons[0] ? [{ chapterIndex, lesson: chapter.lessons[0] }] : [],
  )
  const count = Math.max(PLACEMENT_MIN_PER_CHAPTER, Math.floor(PLACEMENT_QUESTIONS / withLessons.length))
  const chunks: { chapterIndex: number; lesson: LessonContent; count: number }[] = []
  for (const chunk of withLessons) {
    if (chunks.length > 0 && (chunks.length + 1) * count > PLACEMENT_QUESTIONS) break
    chunks.push({ ...chunk, count })
  }
  return chunks
}

export function placementPassedChapters(results: { correct: number; graded: number }[]): number {
  let passed = 0
  for (const { correct, graded } of results) {
    if (graded === 0 || (graded - correct) / graded >= PLACEMENT_MAX_WRONG) break
    passed++
  }
  return passed
}
