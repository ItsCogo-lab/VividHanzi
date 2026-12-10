import { ButtonLink } from '../../../components/ui/ButtonLink.tsx'
import { t } from '../../../i18n/index.ts'
import { pickLocalized } from '../../content/localized.ts'
import { useProgress } from '../../progress/progressContext.ts'
import { getCurrentStreak } from '../../progress/streak.ts'
import { useSettings } from '../../settings/settingsContext.ts'
import { courseProgress, groupParts } from '../coursePath.ts'
import { useCourseProgress } from '../courseProgressContext.ts'
import { activeCourseSlug, continueLesson } from '../path.ts'
import { usePublishedCourses } from '../usePublishedCourses.ts'
import { StreakChip } from './StreakChip.tsx'

/** Home's first card: the lesson to pick up in the course studied last. Nothing before any progress. */
export function ContinueCard() {
  const { courses } = usePublishedCourses()
  const { progress } = useCourseProgress()
  const { progress: studyProgress } = useProgress()
  const { settings } = useSettings()
  const language = settings.meaningLanguage
  const slug = activeCourseSlug(progress, courses.map((c) => c.slug))
  const active = courses.find((c) => c.slug === slug)
  const next = active && continueLesson(active.course, progress[active.slug])
  if (!active || !next) return null

  const group = active.course.chapters.flatMap(groupParts).find((g) => g.parts.some((p) => p.id === next.id))!
  const { done, total } = courseProgress(active.course, progress[active.slug])
  const streak = getCurrentStreak(studyProgress.activity, new Date())
  return (
    <section className="rounded-2xl bg-accent p-4 text-on-accent shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide opacity-80">
            {t('today.continueCourse', { course: pickLocalized(active.course.title, language) })}
          </p>
          <h2 className="mt-1 text-2xl font-semibold">{pickLocalized(group.title, language)}</h2>
          {group.parts.length > 1 && (
            <p className="text-sm opacity-80">
              {t('courses.partOf', { k: group.parts.findIndex((p) => p.id === next.id) + 1, n: group.parts.length })}
            </p>
          )}
        </div>
        {streak > 0 && <StreakChip days={streak} />}
      </div>
      <div
        role="progressbar"
        aria-label={t('courses.progressLabel')}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        className="mt-4 h-2 overflow-hidden rounded-full bg-on-accent/30"
      >
        <div className="h-full rounded-full bg-on-accent" style={{ width: `${total > 0 ? Math.round((done / total) * 100) : 0}%` }} />
      </div>
      <ButtonLink to={`/courses/${active.slug}/lessons/${next.id}`} variant="secondary" className="mt-4 w-full">
        {t('courses.continue')}
      </ButtonLink>
    </section>
  )
}
