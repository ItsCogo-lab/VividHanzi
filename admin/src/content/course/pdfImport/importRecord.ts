import { newLessonId, type CourseContent, type LessonContent } from '../../../../../src/features/content/course.ts'
import type { DraftOutline } from './outlineEdits.ts'
import type { ReviewItem } from './buildLesson.ts'

export type ImportRecord = {
  fingerprint: string
  outline: DraftOutline
  built: Record<string, string>
  chapters: Record<string, string>
  review: ReviewItem[]
  /** reviewKey of the review items the teacher has marked as checked */
  seen: string[]
}

export const reviewKey = (item: ReviewItem) => `${item.lessonId}:${item.kind}:${item.detail}`

const prefixOf = (contentId: string) => `vividhanzi-admin:pdf-import:${contentId}:`
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

export function fingerprintOf(file: { name: string; size: number }, pageCount: number): string {
  return `${file.name}:${file.size}:${pageCount}`
}

function parseRecord(raw: string | null): ImportRecord | null {
  try {
    if (!raw) return null
    const r: unknown = JSON.parse(raw)
    if (!isObject(r) || typeof r.fingerprint !== 'string' || !isObject(r.built) || !isObject(r.chapters) || !Array.isArray(r.review)) return null
    const o = r.outline
    if (!isObject(o) || !Array.isArray(o.chapters) || !Array.isArray(o.skipped) || typeof o.pageCount !== 'number') return null
    // Records saved before `seen` existed have none
    return { ...r, seen: Array.isArray(r.seen) ? r.seen : [] } as unknown as ImportRecord
  } catch {
    return null
  }
}

export function loadRecord(contentId: string, fingerprint: string): ImportRecord | null {
  try {
    return parseRecord(localStorage.getItem(prefixOf(contentId) + fingerprint))
  } catch {
    return null
  }
}

/** Every file imported into this course so far. */
export function listRecords(contentId: string): ImportRecord[] {
  try {
    const prefix = prefixOf(contentId)
    const keys = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)).filter((k): k is string => k?.startsWith(prefix) ?? false)
    return keys.flatMap((k) => parseRecord(localStorage.getItem(k)) ?? [])
  } catch {
    return []
  }
}

/** Forgets every file imported into this course (it was deleted). */
export function removeRecords(contentId: string): void {
  try {
    const prefix = prefixOf(contentId)
    const keys = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)).filter((k): k is string => k?.startsWith(prefix) ?? false)
    keys.forEach((k) => localStorage.removeItem(k))
  } catch {
    // Blocked storage: nothing to forget.
  }
}

export function saveRecord(contentId: string, record: ImportRecord): void {
  try {
    localStorage.setItem(prefixOf(contentId) + record.fingerprint, JSON.stringify(record))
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
  // Imported chapters and lessons keep the book's order, whatever order they were built in
  const outlineChapters = record.outline.chapters
  const chapterRank = new Map(outlineChapters.map((c, i) => [chapterIds[c.key], i]))
  const ownRank = outlineChapters.findIndex((c) => c.key === chapter.key)
  let index = chapters.findIndex((c) => c.id === chapterIds[chapter.key])
  if (index < 0) {
    const used = new Set(chapters.flatMap((c) => [c.id, ...c.lessons.map((l) => l.id)]))
    const id = newLessonId(used)
    const before = chapters.findIndex((c) => (chapterRank.get(c.id) ?? -1) > ownRank)
    index = before < 0 ? chapters.length : before
    chapters.splice(index, 0, { id, title: { vi: chapter.title }, lessons: [] })
    chapterIds[chapter.key] = id
  }
  const lessonKeys = outlineChapters.find((c) => c.key === chapter.key)?.lessons.map((l) => l.key) ?? []
  const lessonRank = new Map(lessonKeys.map((key, i) => [record.built[key], i]))
  const ownLessonRank = lessonKeys.indexOf(outlineLessonKey)
  const lessons = [...chapters[index]!.lessons]
  const beforeLesson = lessons.findIndex((l) => (lessonRank.get(l.id) ?? -1) > ownLessonRank)
  lessons.splice(beforeLesson < 0 ? lessons.length : beforeLesson, 0, lesson)
  chapters[index] = { ...chapters[index]!, lessons }
  return {
    course: { ...course, chapters },
    record: { ...record, chapters: chapterIds, built: { ...record.built, [outlineLessonKey]: lesson.id }, review: [...record.review, ...review] },
  }
}
