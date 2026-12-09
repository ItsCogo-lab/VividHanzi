import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { ButtonLink } from '../../components/ui/ButtonLink.tsx'
import { courseLessons } from '../../features/courses/path.ts'
import { useCourseProgress } from '../../features/courses/courseProgressContext.ts'
import { PASS_SCORE } from '../../features/lessons/LessonSummary.tsx'
import { QuizPlayer } from '../../features/lessons/QuizPlayer.tsx'
import { TEST_OUT_QUESTIONS } from '../../features/lessons/steps.ts'
import { t } from '../../i18n/index.ts'
import { NotFoundPage } from '../NotFoundPage.tsx'
import { CourseGate } from './CourseGate.tsx'

/** A quiz of one lesson's questions; passing marks it done (no SRS writes). */
export function TestOutPage() {
  const { lessonId = '' } = useParams()
  return (
    <CourseGate>
      {(slug, course) => {
        const lesson = courseLessons(course).find((l) => l.id === lessonId)
        return lesson ? (
          <>
            <title>{`${t('courses.testOut')} · ${t('app.name')}`}</title>
            <TestOut key={lesson.id} slug={slug} lesson={lesson} />
          </>
        ) : (
          <NotFoundPage />
        )
      }}
    </CourseGate>
  )
}

function TestOut({ slug, lesson }: { slug: string; lesson: Parameters<typeof QuizPlayer>[0]['chunks'][number]['lesson'] }) {
  const navigate = useNavigate()
  const { markLessonDone } = useCourseProgress()
  const [score, setScore] = useState<number | null>(null)
  const back = `/courses/${slug}`
  if (score !== null) {
    const percent = Math.round(score * 100)
    return (
      <div className="flex flex-col gap-4">
        <p>{t(score >= PASS_SCORE ? 'courses.testOutPassed' : 'courses.testOutFailed', { percent })}</p>
        <ButtonLink to={back} className="self-start">
          {t('courses.backToCourse')}
        </ButtonLink>
      </div>
    )
  }
  return (
    <QuizPlayer
      chunks={[{ lesson, count: TEST_OUT_QUESTIONS }]}
      onExit={() => navigate(back)}
      onDone={([result]) => {
        const value = result && result.graded > 0 ? result.correct / result.graded : 0
        if (value >= PASS_SCORE) markLessonDone(slug, lesson.id, value)
        setScore(value)
      }}
    />
  )
}
