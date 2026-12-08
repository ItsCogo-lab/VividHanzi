import { validateCourse, type CourseContent } from '../../../../src/features/content/course.ts'
import { text } from '../../text.ts'
import { ValidationList } from '../ValidationList.tsx'

/** The course as an outline: chapters, lessons and word counts, with what still blocks it. */
export function CoursePreview({ content, errors: given }: { slug: string; content: CourseContent; errors?: string[] }) {
  const { errors: own, warnings } = validateCourse(content)
  const errors = given ?? own
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">{content.title.vi}</h2>
      {content.level !== null && <p className="text-sm text-ink-muted">{text.course.level(content.level)}</p>}
      <ol className="flex flex-col gap-3">
        {content.chapters.map((chapter) => (
          <li key={chapter.id}>
            <h3 className="font-medium">{chapter.title.vi}</h3>
            <ul className="list-disc pl-5">
              {chapter.lessons.map((lesson) => (
                <li key={lesson.id}>
                  {lesson.title.vi} <span className="text-ink-muted">· {text.course.wordCount(lesson.words.length)}</span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
      <ValidationList errors={errors} warnings={warnings} />
    </section>
  )
}
