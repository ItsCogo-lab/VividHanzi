import { useMemo } from 'react'
import { useNavigate, useParams } from 'react-router'
import { usePublishedContent } from '../../features/content/contentContext.ts'
import { parseCourseContent } from '../../features/content/course.ts'
import { LessonPlayer } from '../../features/lessons/LessonPlayer.tsx'
import { t } from '../../i18n/index.ts'
import { NotFoundPage } from '../NotFoundPage.tsx'

/** A lesson of a published course (retired courses still open). */
export function LessonPage() {
  const { courseSlug = '', lessonId = '' } = useParams()
  const navigate = useNavigate()
  const { items, status } = usePublishedContent()
  const published = items.find((item) => item.kind === 'course' && item.slug === courseSlug)
  const lesson = useMemo(
    () => parseCourseContent(published?.data)?.chapters.flatMap((chapter) => chapter.lessons).find((l) => l.id === lessonId),
    [published, lessonId],
  )
  if (!lesson) {
    if (status !== 'ready') {
      return (
        <p role="status" className="text-ink-muted">
          {t('lesson.loading')}
        </p>
      )
    }
    return <NotFoundPage />
  }
  // key: another lesson is a new session
  return <LessonPlayer key={`${courseSlug}/${lesson.id}`} lesson={lesson} courseSlug={courseSlug} persist onExit={() => navigate('/')} />
}
