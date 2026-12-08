import { Link } from 'react-router'
import { ButtonLink } from '../../components/ui/ButtonLink.tsx'
import { Card } from '../../components/ui/Card.tsx'
import { PageHeader } from '../../components/ui/PageHeader.tsx'
import { pickLocalized } from '../../features/content/localized.ts'
import { useCourseProgress } from '../../features/courses/courseProgressContext.ts'
import { continueLesson, courseLessons, lessonStatus } from '../../features/courses/path.ts'
import { canTestOut } from '../../features/lessons/steps.ts'
import { useSettings } from '../../features/settings/settingsContext.ts'
import { t } from '../../i18n/index.ts'
import { CourseGate } from './CourseGate.tsx'

export function CoursePage() {
  return <CourseGate loadingKey="courses.loading">{(slug, course) => <CourseView slug={slug} course={course} />}</CourseGate>
}

function CourseView({ slug, course }: { slug: string; course: Parameters<typeof courseLessons>[0] }) {
  const { progress } = useCourseProgress()
  const { settings } = useSettings()
  const language = settings.meaningLanguage
  const state = progress[slug]
  const next = continueLesson(course, state)
  const base = `/courses/${slug}`
  return (
    <>
      <PageHeader
        title={pickLocalized(course.title, language)}
        description={[course.level !== null && t('courses.level', { level: course.level }), pickLocalized(course.description, language)]
          .filter(Boolean)
          .join(' · ')}
      />
      <div className="flex flex-col gap-4 sm:gap-6">
        <div className="flex flex-wrap items-center gap-3">
          {next ? <ButtonLink to={`${base}/lessons/${next.id}`}>{t('courses.continue')}</ButtonLink> : <p>{t('courses.finished')}</p>}
          {courseLessons(course).every((l) => state?.lessons[l.id] === undefined) && (
            <ButtonLink variant="secondary" to={`${base}/placement`}>
              {t('courses.placement')}
            </ButtonLink>
          )}
        </div>
        {course.chapters.map((chapter) => (
          <Card key={chapter.id}>
            <h2 className="mb-3 text-lg font-semibold">{pickLocalized(chapter.title, language)}</h2>
            <ul className="flex flex-col">
              {chapter.lessons.map((lesson) => {
                const status = lessonStatus(course, state, lesson.id)
                const title = pickLocalized(lesson.title, language)
                return (
                  <li key={lesson.id} className="flex flex-wrap items-center justify-between gap-x-3 py-2">
                    {status === 'locked' ? (
                      <span aria-disabled="true" className="text-ink-muted">
                        {title} <span aria-hidden="true">🔒</span> <span className="text-sm">{t('courses.locked')}</span>
                      </span>
                    ) : (
                      <Link to={`${base}/lessons/${lesson.id}`} className="hover:underline">
                        {title}
                        {status === 'done' && (
                          <span className="ml-2 text-sm text-accent-strong">
                            <span aria-hidden="true">✓</span> {t('courses.done')}
                          </span>
                        )}
                      </Link>
                    )}
                    {status !== 'done' && canTestOut(lesson) && (
                      <Link to={`${base}/lessons/${lesson.id}/test`} className="inline-flex min-h-11 items-center text-sm text-ink-muted hover:underline">
                        {t('courses.testOut')}
                      </Link>
                    )}
                  </li>
                )
              })}
            </ul>
          </Card>
        ))}
      </div>
    </>
  )
}
