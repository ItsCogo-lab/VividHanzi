import { newLessonId } from '../../../../../src/features/content/course.ts'
import type { ImportOutline, OutlineLesson } from '../../../../../supabase/functions/ai-fill/courseImport.ts'

export type DraftLesson = OutlineLesson & { key: string; selected: boolean }
export type DraftChapter = { key: string; title: string; lessons: DraftLesson[] }
export type DraftOutline = { chapters: DraftChapter[]; skipped: OutlineLesson[]; pageCount: number }

/** "Bài 1: Hội thoại 1 – …" → "Hội thoại 1 – …": the course outline numbers chapters and lessons itself. */
export function stripNumbering(title: string): string {
  const rest = title.replace(/^\s*(chương|bài|phần|lesson|chapter|unit|part)\s*\d+\s*[:.\-–—]\s*/iu, '')
  return rest.trim() === '' ? title.trim() : rest.trim()
}

export function toDraft(outline: ImportOutline, pageCount: number): DraftOutline {
  const used = new Set<string>()
  const key = () => {
    const k = newLessonId(used)
    used.add(k)
    return k
  }
  return {
    pageCount,
    skipped: outline.skipped,
    chapters: outline.chapters.map((c) => ({
      key: key(),
      title: stripNumbering(c.title),
      lessons: c.lessons.map((l) => ({ ...l, title: stripNumbering(l.title), key: key(), selected: true })),
    })),
  }
}

const mapLessons = (d: DraftOutline, change: (lessons: DraftLesson[]) => DraftLesson[], chapterKey?: string): DraftOutline => ({
  ...d,
  chapters: d.chapters
    .map((c) => (chapterKey === undefined || c.key === chapterKey ? { ...c, lessons: change(c.lessons) } : c))
    .filter((c) => c.lessons.length > 0),
})

const editLesson = (d: DraftOutline, lessonKey: string, patch: (l: DraftLesson) => Partial<DraftLesson>) =>
  mapLessons(d, (ls) => ls.map((l) => (l.key === lessonKey ? { ...l, ...patch(l) } : l)))

export const renameChapter = (d: DraftOutline, chapterKey: string, title: string): DraftOutline => ({
  ...d,
  chapters: d.chapters.map((c) => (c.key === chapterKey ? { ...c, title } : c)),
})

export const renameLesson = (d: DraftOutline, lessonKey: string, title: string) => editLesson(d, lessonKey, () => ({ title }))

export function setRange(d: DraftOutline, lessonKey: string, from: number, to: number): DraftOutline {
  const clamp = (n: number) => Math.min(d.pageCount, Math.max(1, Math.round(n) || 1))
  const [a, b] = [clamp(from), clamp(to)]
  return editLesson(d, lessonKey, () => ({ from: Math.min(a, b), to: Math.max(a, b) }))
}

export const toggleLesson = (d: DraftOutline, lessonKey: string) => editLesson(d, lessonKey, (l) => ({ selected: !l.selected }))

export const removeLesson = (d: DraftOutline, lessonKey: string) => mapLessons(d, (ls) => ls.filter((l) => l.key !== lessonKey))

export function mergeWithPrevious(d: DraftOutline, lessonKey: string): DraftOutline {
  return mapLessons(d, (ls) => {
    const i = ls.findIndex((l) => l.key === lessonKey)
    if (i < 1) return ls
    const merged = { ...ls[i - 1]!, to: Math.max(ls[i - 1]!.to, ls[i]!.to) }
    return [...ls.slice(0, i - 1), merged, ...ls.slice(i + 1)]
  })
}

export function addLesson(d: DraftOutline, chapterKey: string): DraftOutline {
  const used = new Set(d.chapters.flatMap((c) => [c.key, ...c.lessons.map((l) => l.key)]))
  return mapLessons(
    d,
    (ls) => {
      const page = Math.min(d.pageCount, (ls[ls.length - 1]?.to ?? 0) + 1)
      return [...ls, { key: newLessonId(used), title: '', from: page, to: page, selected: true }]
    },
    chapterKey,
  )
}

export const selectedLessons = (d: DraftOutline) =>
  d.chapters.flatMap((chapter) => chapter.lessons.filter((l) => l.selected).map((lesson) => ({ chapter, lesson })))
