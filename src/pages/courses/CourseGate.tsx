import type { ReactNode } from 'react'
import { useParams } from 'react-router'
import type { CourseContent } from '../../features/content/course.ts'
import { usePublishedCourses } from '../../features/courses/usePublishedCourses.ts'
import { t, type MessageKey } from '../../i18n/index.ts'
import { NotFoundPage } from '../NotFoundPage.tsx'

/** Renders `children` for the course in the URL; loading or not found otherwise. */
export function CourseGate({ children, loadingKey = 'lesson.loading' }: { children: (slug: string, course: CourseContent) => ReactNode; loadingKey?: MessageKey }) {
  const { courseSlug = '' } = useParams()
  const { courses, status } = usePublishedCourses()
  const course = courses.find((c) => c.slug === courseSlug)?.course
  if (course) return children(courseSlug, course)
  if (status !== 'ready') {
    return (
      <p role="status" className="text-ink-muted">
        {t(loadingKey)}
      </p>
    )
  }
  return <NotFoundPage />
}
