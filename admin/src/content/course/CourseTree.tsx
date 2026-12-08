import { Button } from '../../../../src/components/ui/Button.tsx'
import type { CourseContent } from '../../../../src/features/content/course.ts'
import { text } from '../../text.ts'
import {
  addChapter,
  addLesson,
  moveChapter,
  moveLesson,
  removeChapter,
  removeLesson,
  renameChapter,
} from './courseEdits.ts'

const inputClasses = 'rounded-xl border border-line bg-surface px-3 py-2'

type CourseTreeProps = {
  course: CourseContent
  selectedId: string | null
  /** Live lessons: their delete button stays disabled. */
  publishedIds: ReadonlySet<string>
  onChange: (course: CourseContent) => void
  onSelect: (lessonId: string | null) => void
}

/** The chapters and lessons as an editable outline. */
export function CourseTree({ course, selectedId, publishedIds, onChange, onSelect }: CourseTreeProps) {
  return (
    <section aria-label={text.course.chapters} className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">{text.course.chapters}</h2>
      {course.chapters.map((chapter, ci) => {
        const name = chapter.title.vi || text.course.untitled
        return (
          <div key={chapter.id} className="flex flex-col gap-2 rounded-xl border border-line p-3">
            <div className="flex flex-wrap items-center gap-2">
              <input
                aria-label={text.course.chapterTitleVi(ci + 1)}
                placeholder={text.course.chapterTitleVi(ci + 1)}
                value={chapter.title.vi}
                onChange={(event) => onChange(renameChapter(course, chapter.id, 'vi', event.target.value))}
                className={`${inputClasses} min-w-0 flex-1`}
              />
              <input
                aria-label={text.course.chapterTitleEn(ci + 1)}
                placeholder={text.course.chapterTitleEn(ci + 1)}
                value={chapter.title.en ?? ''}
                onChange={(event) => onChange(renameChapter(course, chapter.id, 'en', event.target.value))}
                className={`${inputClasses} min-w-0 flex-1`}
              />
              <Button aria-label={`${text.course.moveUp} ${name}`} disabled={ci === 0} onClick={() => onChange(moveChapter(course, chapter.id, -1))}>
                ↑
              </Button>
              <Button aria-label={`${text.course.moveDown} ${name}`} disabled={ci === course.chapters.length - 1} onClick={() => onChange(moveChapter(course, chapter.id, 1))}>
                ↓
              </Button>
              <Button
                aria-label={text.course.deleteChapter(name)}
                disabled={chapter.lessons.length > 0}
                onClick={() => onChange(removeChapter(course, chapter.id))}
              >
                {text.course.delete}
              </Button>
            </div>
            <ul className="flex flex-col gap-1">
              {chapter.lessons.map((lesson, li) => {
                const lessonName = lesson.title.vi || text.course.untitled
                const published = publishedIds.has(lesson.id)
                return (
                  <li key={lesson.id} className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-current={lesson.id === selectedId}
                      onClick={() => onSelect(lesson.id)}
                      className={`min-w-0 flex-1 truncate rounded-lg px-3 py-1.5 text-left hover:bg-paper ${
                        lesson.id === selectedId ? 'bg-paper font-medium' : ''
                      }`}
                    >
                      {lessonName}
                    </button>
                    <Button aria-label={`${text.course.moveUp} ${lessonName}`} disabled={ci === 0 && li === 0} onClick={() => onChange(moveLesson(course, lesson.id, -1))}>
                      ↑
                    </Button>
                    <Button
                      aria-label={`${text.course.moveDown} ${lessonName}`}
                      disabled={ci === course.chapters.length - 1 && li === chapter.lessons.length - 1}
                      onClick={() => onChange(moveLesson(course, lesson.id, 1))}>
                      ↓
                    </Button>
                    <Button
                      aria-label={text.course.deleteLesson(lessonName)}
                      title={published ? text.course.lessonPublished : undefined}
                      disabled={published}
                      onClick={() => {
                        if (lesson.id === selectedId) onSelect(null)
                        onChange(removeLesson(course, lesson.id))
                      }}
                    >
                      {text.course.delete}
                    </Button>
                  </li>
                )
              })}
            </ul>
            <div>
              <Button
                onClick={() => {
                  const next = addLesson(course, chapter.id)
                  onChange(next)
                  onSelect(next.chapters[ci]!.lessons.at(-1)!.id)
                }}
              >{text.course.addLesson}</Button>
            </div>
          </div>
        )
      })}
      <div>
        <Button onClick={() => onChange(addChapter(course))}>{text.course.addChapter}</Button>
      </div>
    </section>
  )
}
