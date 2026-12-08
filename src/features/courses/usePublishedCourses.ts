import { useMemo } from 'react'
import { usePublishedContent, type PublishedContentState } from '../content/contentContext.ts'
import { parseCourseContent, type CourseContent } from '../content/course.ts'
import { sortCourses } from './path.ts'

/** The published courses (retired ones included, so they still open by URL); broken data is skipped. */
export function usePublishedCourses(): { courses: { slug: string; course: CourseContent; retired: boolean }[]; status: PublishedContentState['status'] } {
  const { items, status } = usePublishedContent()
  const courses = useMemo(
    () =>
      sortCourses(
        items.flatMap((item) => {
          const course = item.kind === 'course' ? parseCourseContent(item.data) : null
          return course ? [{ slug: item.slug, course, retired: item.retired }] : []
        }),
      ),
    [items],
  )
  return { courses, status }
}
