import type { CourseContent, CourseIssue } from '../../../../src/features/content/course.ts'
import { reviewKey } from './pdfImport/importRecord.ts'
import type { ReviewItem } from './pdfImport/buildLesson.ts'

export type LessonState = 'error' | 'review' | 'ready'
export type LessonStatus = { errors: number; reviews: ReviewItem[]; state: LessonState }

// A grammar point with no note does not stop a lesson from being taught: listed on its own, not counted in the lesson
const isGrammar = (r: ReviewItem) => r.kind === 'unmatched_grammar'

/** Status of every lesson in the course. Review items of lessons no longer in it are dropped. */
export function lessonStatuses(course: CourseContent, issues: CourseIssue[], reviews: ReviewItem[], seen: ReadonlySet<string>): Map<string, LessonStatus> {
  const result = new Map<string, LessonStatus>()
  for (const chapter of course.chapters) {
    for (const { id } of chapter.lessons) {
      const errors = issues.filter((i) => i.lessonId === id).length
      const open = reviews.filter((r) => r.lessonId === id && !isGrammar(r) && !seen.has(reviewKey(r)))
      result.set(id, { errors, reviews: open, state: errors > 0 ? 'error' : open.length > 0 ? 'review' : 'ready' })
    }
  }
  return result
}

/** Grammar points the AI found with no note yet, once each across the course's lessons, with their review items. */
export function pendingGrammar(course: CourseContent, reviews: ReviewItem[], seen: ReadonlySet<string>): { detail: string; items: ReviewItem[] }[] {
  const lessons = new Set(course.chapters.flatMap((c) => c.lessons.map((l) => l.id)))
  const byDetail = new Map<string, ReviewItem[]>()
  for (const r of reviews) {
    if (!isGrammar(r) || !lessons.has(r.lessonId) || seen.has(reviewKey(r))) continue
    byDetail.set(r.detail, [...(byDetail.get(r.detail) ?? []), r])
  }
  return [...byDetail].map(([detail, items]) => ({ detail, items }))
}

export function courseSummary(statuses: Map<string, LessonStatus>) {
  const all = [...statuses.values()]
  const count = (state: LessonState) => all.filter((s) => s.state === state).length
  return {
    lessons: all.length,
    ready: count('ready'),
    error: count('error'),
    review: count('review'),
    reviewItems: all.reduce((n, s) => n + s.reviews.length, 0),
  }
}
