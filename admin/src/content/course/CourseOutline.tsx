import { Button } from '../../../../src/components/ui/Button.tsx'
import type { CourseContent, CourseIssue } from '../../../../src/features/content/course.ts'
import { text } from '../../text.ts'
import type { LessonState, LessonStatus } from './courseStatus.ts'
import { addChapter, addLesson, moveChapter, moveLesson, removeChapter, removeLesson } from './courseEdits.ts'

export type CourseSelection = { type: 'course' } | { type: 'chapter'; id: string } | { type: 'lesson'; id: string }

type CourseOutlineProps = {
  course: CourseContent
  selection: CourseSelection
  /** Live lessons: their delete button stays disabled. */
  publishedIds: ReadonlySet<string>
  issues: CourseIssue[]
  statuses: Map<string, LessonStatus>
  onChange: (course: CourseContent) => void
  onSelect: (selection: CourseSelection) => void
}

const small = 'px-2 py-1 text-sm'
// Compact square buttons for the row tools, so the names keep their room
const tool = 'h-7 w-7 px-0! py-0! text-sm'
// Hidden until the row is hovered or holds the focus: always there for the keyboard.
// Laid over the row's right end, so the name keeps the whole width when the tools are hidden
const rowTools =
  'absolute right-0 top-1/2 flex -translate-y-1/2 gap-1 rounded-lg bg-surface pl-1 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:static [@media(hover:none)]:translate-y-0 [@media(hover:none)]:opacity-100'

const itemClasses = (on: boolean) =>
  `min-w-0 flex-1 rounded-lg px-2 py-1.5 text-left break-words ${on ? 'bg-accent-soft font-medium text-accent-strong' : 'hover:bg-paper'}`

const DOT: Record<LessonState, string> = { ready: 'text-status-published-ink', error: 'text-status-changes-ink', review: 'text-status-review-ink' }

function StatusDot({ state }: { state: LessonState }) {
  return (
    <>
      <span aria-hidden="true" className={`ml-1 shrink-0 ${DOT[state]}`}>
        ●
      </span>
      <span className="sr-only">{` ${text.course.statusLabel[state]}`}</span>
    </>
  )
}

/** A chapter shows a dot only for errors of its own. */
function ErrorDot({ on }: { on: boolean }) {
  return on ? <StatusDot state="error" /> : null
}

/** Left column of the course editor: course info, then chapters and lessons to pick and arrange. */
export function CourseOutline({ course, selection, publishedIds, issues, statuses, onChange, onSelect }: CourseOutlineProps) {
  const isOn = (type: CourseSelection['type'], id?: string) =>
    selection.type === type && (selection.type === 'course' || ('id' in selection && selection.id === id))
  const chapterHasErrors = (id: string) => issues.some((issue) => issue.chapterId === id && !issue.lessonId)

  return (
    <div className="flex flex-col gap-2">
      <button type="button" aria-current={isOn('course')} onClick={() => onSelect({ type: 'course' })} className={itemClasses(isOn('course'))}>
        {text.course.courseInfo}
      </button>
      <ul className="flex flex-col gap-2">
        {course.chapters.map((chapter, ci) => {
          const name = chapter.title.vi || text.course.untitled
          return (
            <li key={chapter.id} className="flex flex-col gap-1">
              <div className="group relative flex items-center gap-1">
                <button
                  type="button"
                  aria-current={isOn('chapter', chapter.id)}
                  onClick={() => onSelect({ type: 'chapter', id: chapter.id })}
                  className={`${itemClasses(isOn('chapter', chapter.id))} flex items-center font-semibold`}
                >
                  <span className="min-w-0 truncate">{name}</span>
                  <ErrorDot on={chapterHasErrors(chapter.id)} />
                </button>
                <div className={rowTools}>
                  <Button variant="secondary" className={tool} aria-label={`${text.course.moveUp} ${name}`} disabled={ci === 0} onClick={() => onChange(moveChapter(course, chapter.id, -1))}>
                    ↑
                  </Button>
                  <Button
                    variant="secondary"
                    className={tool}
                    aria-label={`${text.course.moveDown} ${name}`}
                    disabled={ci === course.chapters.length - 1}
                    onClick={() => onChange(moveChapter(course, chapter.id, 1))}
                  >
                    ↓
                  </Button>
                  <Button
                    variant="danger-quiet"
                    className={tool}
                    aria-label={text.course.deleteChapter(name)}
                    disabled={chapter.lessons.length > 0}
                    onClick={() => onChange(removeChapter(course, chapter.id))}
                  >
                    ✕
                  </Button>
                </div>
              </div>
              <ul className="flex flex-col gap-1 pl-3">
                {chapter.lessons.map((lesson, li) => {
                  const lessonName = lesson.title.vi || text.course.untitled
                  const published = publishedIds.has(lesson.id)
                  return (
                    <li key={lesson.id} className="group relative flex items-center gap-1">
                      <button
                        type="button"
                        aria-current={isOn('lesson', lesson.id)}
                        onClick={() => onSelect({ type: 'lesson', id: lesson.id })}
                        title={text.course.lessonItem(li + 1, lessonName)}
                        className={`${itemClasses(isOn('lesson', lesson.id))} flex items-center`}
                      >
                        <span className="min-w-0 truncate">{text.course.lessonItem(li + 1, lessonName)}</span>
                        <StatusDot state={statuses.get(lesson.id)?.state ?? 'ready'} />
                      </button>
                      <div className={rowTools}>
                        <Button
                          variant="secondary"
                          className={tool}
                          aria-label={`${text.course.moveUp} ${lessonName}`}
                          disabled={ci === 0 && li === 0}
                          onClick={() => onChange(moveLesson(course, lesson.id, -1))}
                        >
                          ↑
                        </Button>
                        <Button
                          variant="secondary"
                          className={tool}
                          aria-label={`${text.course.moveDown} ${lessonName}`}
                          disabled={ci === course.chapters.length - 1 && li === chapter.lessons.length - 1}
                          onClick={() => onChange(moveLesson(course, lesson.id, 1))}
                        >
                          ↓
                        </Button>
                        <Button
                          variant="danger-quiet"
                          className={tool}
                          aria-label={text.course.deleteLesson(lessonName)}
                          title={published ? text.course.lessonPublished : undefined}
                          disabled={published}
                          onClick={() => onChange(removeLesson(course, lesson.id))}
                        >
                          ✕
                        </Button>
                      </div>
                    </li>
                  )
                })}
                <li>
                  <Button
                    variant="secondary"
                    className={small}
                    onClick={() => {
                      const next = addLesson(course, chapter.id)
                      onChange(next)
                      onSelect({ type: 'lesson', id: next.chapters[ci]!.lessons.at(-1)!.id })
                    }}
                  >
                    {text.course.addLesson}
                  </Button>
                </li>
              </ul>
            </li>
          )
        })}
      </ul>
      <div>
        <Button
          variant="secondary"
          className={small}
          onClick={() => {
            const next = addChapter(course)
            onChange(next)
            onSelect({ type: 'chapter', id: next.chapters.at(-1)!.id })
          }}
        >
          {text.course.addChapter}
        </Button>
      </div>
    </div>
  )
}
