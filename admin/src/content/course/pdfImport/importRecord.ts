import { newLessonId, type CourseContent, type LessonContent } from '../../../../../src/features/content/course.ts'
import type { DraftOutline } from './outlineEdits.ts'
import type { ReviewItem } from './buildLesson.ts'

export type ImportRecord = {
  fingerprint: string
  outline: DraftOutline
  built: Record<string, string>
  chapters: Record<string, string>
  review: ReviewItem[]
}

const keyOf = (contentId: string) => `vividhanzi-admin:pdf-import:${contentId}`
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

export function fingerprintOf(file: { name: string; size: number }, pageCount: number): string {
  return `${file.name}:${file.size}:${pageCount}`
}

export function loadRecord(contentId: string): ImportRecord | null {
  try {
    const raw = localStorage.getItem(keyOf(contentId))
    if (!raw) return null
    const r: unknown = JSON.parse(raw)
    if (!isObject(r) || typeof r.fingerprint !== 'string' || !isObject(r.built) || !isObject(r.chapters) || !Array.isArray(r.review)) return null
    const o = r.outline
    if (!isObject(o) || !Array.isArray(o.chapters) || !Array.isArray(o.skipped) || typeof o.pageCount !== 'number') return null
    return r as unknown as ImportRecord
  } catch {
    return null
  }
}

export function saveRecord(contentId: string, record: ImportRecord): void {
  try {
    localStorage.setItem(keyOf(contentId), JSON.stringify(record))
  } catch {
    // Quota or blocked storage: the record is only a convenience, so keep going.
  }
}

export function appendImported(
  course: CourseContent,
  record: ImportRecord,
  chapter: { key: string; title: string },
  lesson: LessonContent,
  outlineLessonKey: string,
  review: ReviewItem[],
): { course: CourseContent; record: ImportRecord } {
  const chapters = [...course.chapters]
  const chapterIds = { ...record.chapters }
  let index = chapters.findIndex((c) => c.id === chapterIds[chapter.key])
  if (index < 0) {
    const used = new Set(chapters.flatMap((c) => [c.id, ...c.lessons.map((l) => l.id)]))
    const id = newLessonId(used)
    chapters.push({ id, title: { vi: chapter.title }, lessons: [] })
    chapterIds[chapter.key] = id
    index = chapters.length - 1
  }
  chapters[index] = { ...chapters[index]!, lessons: [...chapters[index]!.lessons, lesson] }
  return {
    course: { ...course, chapters },
    record: { ...record, chapters: chapterIds, built: { ...record.built, [outlineLessonKey]: lesson.id }, review: [...record.review, ...review] },
  }
}
