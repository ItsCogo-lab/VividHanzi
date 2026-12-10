import type { CourseContent, CourseIssue } from '../../../../src/features/content/course.ts'
import { reviewKey } from './pdfImport/importRecord.ts'
import type { ReviewItem } from './pdfImport/buildLesson.ts'

export type LessonState = 'error' | 'review' | 'ready'
export type LessonStatus = { errors: number; reviews: ReviewItem[]; state: LessonState }

/** Status of every lesson in the course. Review items of lessons no longer in it are dropped. */
export function lessonStatuses(course: CourseContent, issues: CourseIssue[], reviews: ReviewItem[], seen: ReadonlySet<string>): Map<string, LessonStatus> {
  const result = new Map<string, LessonStatus>()
  for (const chapter of course.chapters) {
    for (const { id } of chapter.lessons) {
      const errors = issues.filter((i) => i.lessonId === id).length
      const open = reviews.filter((r) => r.lessonId === id && !seen.has(reviewKey(r)))
      result.set(id, { errors, reviews: open, state: errors > 0 ? 'error' : open.length > 0 ? 'review' : 'ready' })
    }
  }
  return result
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
