import { Link } from 'react-router'
import { Card } from '../../components/ui/Card.tsx'
import { PageHeader } from '../../components/ui/PageHeader.tsx'
import { pickLocalized } from '../../features/content/localized.ts'
import { courseLessons } from '../../features/courses/path.ts'
import { useCourseProgress } from '../../features/courses/courseProgressContext.ts'
import { usePublishedCourses } from '../../features/courses/usePublishedCourses.ts'
import { useSettings } from '../../features/settings/settingsContext.ts'
import { t } from '../../i18n/index.ts'

/** The published courses, by level. */
export function CoursesPage() {
  const { courses: all, status } = usePublishedCourses()
  const courses = all.filter((c) => !c.retired)
  const { progress } = useCourseProgress()
  const { settings } = useSettings()
  const language = settings.meaningLanguage
  return (
    <>
      <PageHeader title={t('nav.courses')} description={t('courses.description')} />
      <div className="flex flex-col gap-4 sm:gap-6">
        {courses.length === 0 && (
          <p role={status === 'ready' ? undefined : 'status'} className="text-ink-muted">
            {status === 'ready' ? t('courses.empty') : t('courses.loading')}
          </p>
        )}
        {courses.map(({ slug, course }) => {
          const lessons = courseLessons(course)
          const done = lessons.filter((l) => progress[slug]?.lessons[l.id] !== undefined).length
          return (
            <Card key={slug} className="flex flex-col gap-2">
              <h2 className="text-lg font-semibold">
                <Link to={`/courses/${slug}`} className="hover:underline">
                  {pickLocalized(course.title, language)}
                </Link>
              </h2>
              {course.level !== null && <p className="text-sm text-ink-muted">{t('courses.level', { level: course.level })}</p>}
              <p>{pickLocalized(course.description, language)}</p>
              <p className="text-sm text-ink-muted">{t('courses.lessonsDone', { done, total: lessons.length })}</p>
            </Card>
          )
        })}
      </div>
    </>
  )
}
