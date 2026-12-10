import type { CourseContent, LessonContent } from '../content/course.ts'

/** Most words a lesson plays at once; a textbook lesson (20-30 words) plays as several parts. */
export const PART_SIZE = 8

const hanziOf = (id: string) => id.slice(id.indexOf(':') + 1)

/** A lesson of more than PART_SIZE words as parts `<id>~k`; shorter lessons as they are. */
export function splitLesson(lesson: LessonContent): LessonContent[] {
  const total = lesson.words.length
  if (total <= PART_SIZE) return [lesson]
  const n = Math.ceil(total / PART_SIZE)
  // Even sizes, the larger ones first: 23 → 8, 8, 7
  const sizes = Array.from({ length: n }, (_, k) => Math.floor(total / n) + (k < total % n ? 1 : 0))
  const words = sizes.map((size, k) => {
    const start = sizes.slice(0, k).reduce((a, b) => a + b, 0)
    return lesson.words.slice(start, start + size)
  })
  const last = n - 1
  // A sentence comes once every lesson word in it has been introduced; blanks go with the grammar, at the end
  const partOf = (sentence: LessonContent['sentences'][number]) => {
    if (sentence.blank !== undefined) return last
    const text = sentence.words.map((w) => w.text).join('')
    const parts = words.flatMap((ids, k) => (ids.some((id) => text.includes(hanziOf(id))) ? [k] : []))
    return parts.length > 0 ? Math.max(...parts) : last
  }
  const sentenceParts = lesson.sentences.map(partOf)
  return words.map((ids, k) => ({
    ...lesson,
    id: `${lesson.id}~${k + 1}`,
    title: {
      vi: `${lesson.title.vi} · Phần ${k + 1}/${n}`,
      ...(lesson.title.en !== undefined ? { en: `${lesson.title.en} · Part ${k + 1}/${n}` } : {}),
    },
    words: ids,
    sentences: lesson.sentences.filter((_, i) => sentenceParts[i] === k),
    ...(k === last ? {} : { grammar: [], dialogue: null, questions: [] }),
  }))
}

/** The course with every long lesson replaced by its parts; the same object when none is long. */
export function splitCourse(course: CourseContent): CourseContent {
  if (!course.chapters.some((c) => c.lessons.some((l) => l.words.length > PART_SIZE))) return course
  return { ...course, chapters: course.chapters.map((c) => ({ ...c, lessons: c.lessons.flatMap(splitLesson) })) }
}
