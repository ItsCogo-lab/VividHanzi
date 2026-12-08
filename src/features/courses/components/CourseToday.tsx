import { useNavigate } from 'react-router'
import { Button } from '../../../components/ui/Button.tsx'
import { ButtonLink } from '../../../components/ui/ButtonLink.tsx'
import { t } from '../../../i18n/index.ts'
import { pickLocalized } from '../../content/localized.ts'
import { useSettings } from '../../settings/settingsContext.ts'
import { useCourseProgress } from '../courseProgressContext.ts'
import { activeCourseSlug, continueLesson } from '../path.ts'
import { usePublishedCourses } from '../usePublishedCourses.ts'

/** Minutes offered on day one and the daily goal (answers, ~30 s each) each stands for. */
export const GOAL_MINUTES = [
  { minutes: 5, dailyGoal: 10 },
  { minutes: 10, dailyGoal: 20 },
  { minutes: 15, dailyGoal: 30 },
] as const

/** The course part of Home "Today": day-one choices, or the lesson to continue, plus today's review. */
export function CourseToday({ dueCount }: { dueCount: number }) {
  const { courses } = usePublishedCourses()
  const { progress, startCourse } = useCourseProgress()
  const { settings, updateSettings } = useSettings()
  const navigate = useNavigate()
  const language = settings.meaningLanguage
  const lowest = courses.find((c) => !c.retired && c.course.chapters.some((ch) => ch.lessons.length > 0))
  if (courses.length === 0 || !lowest) return null

  const review = dueCount > 0 && (
    <ButtonLink variant="secondary" to="/study/practice">
      {t('today.review', { count: dueCount })}
    </ButtonLink>
  )
  const dayOne = courses.every((c) => progress[c.slug] === undefined)
  if (dayOne) {
    const first = continueLesson(lowest.course, undefined)
    return (
      <div className="mt-4 flex flex-col items-start gap-3 border-t border-line pt-4">
        <h3 className="font-medium">{t('today.start')}</h3>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            onClick={() => {
              startCourse(lowest.slug)
              if (first) navigate(`/courses/${lowest.slug}/lessons/${first.id}`)
            }}
          >
            {t('today.beginner')}
          </Button>
          <ButtonLink variant="secondary" to={`/courses/${lowest.slug}/placement`}>
            {t('courses.placement')}
          </ButtonLink>
        </div>
        <div className="flex flex-wrap gap-2">
          {GOAL_MINUTES.map(({ minutes, dailyGoal }) => (
            <Button
              key={minutes}
              variant={settings.dailyGoal === dailyGoal ? 'primary' : 'secondary'}
              aria-pressed={settings.dailyGoal === dailyGoal}
              onClick={() => updateSettings({ dailyGoal })}
            >
              {t('today.goalMinutes', { minutes })}
            </Button>
          ))}
        </div>
        {review}
      </div>
    )
  }

  const slug = activeCourseSlug(progress, courses.map((c) => c.slug))
  const active = courses.find((c) => c.slug === slug)
  const next = active && continueLesson(active.course, progress[active.slug])
  return (
    <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-line pt-4">
      {active && next ? (
        <ButtonLink to={`/courses/${active.slug}/lessons/${next.id}`}>
          {t('today.continue', { lesson: pickLocalized(next.title, language) })}
        </ButtonLink>
      ) : (
        <>
          <p>{t('courses.finished')}</p>
          <ButtonLink variant="secondary" to="/courses">
            {t('nav.courses')}
          </ButtonLink>
        </>
      )}
      {review}
    </div>
  )
}
