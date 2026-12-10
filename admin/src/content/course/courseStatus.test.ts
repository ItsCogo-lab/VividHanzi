import { describe, expect, it } from 'vitest'
import type { CourseContent, CourseIssue, LessonContent } from '../../../../src/features/content/course.ts'
import { aiNotes, courseSummary, lessonStatuses, pendingGrammar } from './courseStatus.ts'
import { reviewKey } from './pdfImport/importRecord.ts'

const lesson = (id: string): LessonContent => ({ id, title: { vi: id }, words: [], grammar: [], sentences: [], dialogue: null, questions: [] })
const course: CourseContent = {
  title: { vi: 'C' },
  description: { vi: '' },
  level: null,
  chapters: [{ id: 'ch', title: { vi: 'Ch' }, lessons: [lesson('A'), lesson('B'), lesson('C')] }],
}
const rev = (lessonId: string, detail: string) => ({ lessonId, kind: 'truncated' as const, detail })
const issue = (message: string, lessonId?: string, chapterId?: string): CourseIssue => ({ message, lessonId, chapterId })

describe('lessonStatuses', () => {
  const reviews = [rev('A', 'a1'), rev('B', 'b1'), rev('B', 'b2'), rev('gone', 'g1')]
  const issues = [issue('e1', 'A', 'ch'), issue('e2', 'A', 'ch'), issue('chapter error', undefined, 'ch'), issue('course error')]
  const statuses = lessonStatuses(course, issues, reviews, new Set([reviewKey(rev('B', 'b1'))]))

  it('marks a lesson with errors, whatever else it has', () => {
    expect(statuses.get('A')).toMatchObject({ state: 'error', errors: 2 })
    expect(statuses.get('A')!.reviews).toHaveLength(1)
  })
  it('keeps only unseen review items', () => {
    expect(statuses.get('B')).toMatchObject({ state: 'review', errors: 0, reviews: [rev('B', 'b2')] })
  })
  it('marks a clean lesson ready', () => expect(statuses.get('C')).toEqual({ state: 'ready', errors: 0, reviews: [] }))
  it('ignores review items of lessons no longer in the course', () => {
    expect(statuses.has('gone')).toBe(false)
    expect(statuses.size).toBe(3)
  })
  it('ignores chapter and course errors', () => {
    expect(lessonStatuses(course, [issue('x', undefined, 'ch'), issue('y')], [], new Set()).get('C')!.state).toBe('ready')
  })
  it('sums up', () => {
    expect(courseSummary(statuses)).toEqual({ lessons: 3, ready: 1, error: 1, review: 1, reviewItems: 2 })
  })
  it('leaves grammar points without a note out of a lesson, so it can be ready', () => {
    const grammar = { lessonId: 'C', kind: 'unmatched_grammar' as const, detail: 'g' }
    expect(lessonStatuses(course, [], [grammar], new Set()).get('C')!.state).toBe('ready')
  })
})

describe('aiNotes', () => {
  const note = (lessonId: string, detail: string) => ({ lessonId, kind: 'ai_problem' as const, detail })
  it('lists the AI remarks apart; they leave a lesson ready, a missing translation does not', () => {
    const reviews = [note('B', 'Sách không đặt tên hội thoại'), note('A', 'Thiếu bản dịch: 你好'), note('gone', 'x'), note('C', 'đã đọc')]
    const seen = new Set([reviewKey(note('C', 'đã đọc'))])
    expect(aiNotes(course, reviews, seen)).toEqual([note('B', 'Sách không đặt tên hội thoại')])
    const s = lessonStatuses(course, [], reviews, seen)
    expect(s.get('B')!.state).toBe('ready')
    expect(s.get('A')!.state).toBe('review')
  })
})

describe('pendingGrammar', () => {
  const g = (lessonId: string, detail: string) => ({ lessonId, kind: 'unmatched_grammar' as const, detail })
  it('groups unseen grammar points of lessons still in the course by name', () => {
    const reviews = [g('A', 'x'), g('B', 'x'), g('C', 'y'), g('gone', 'z'), rev('A', 'a1'), g('B', 'seen')]
    expect(pendingGrammar(course, reviews, new Set([reviewKey(g('B', 'seen'))]))).toEqual([
      { detail: 'x', items: [g('A', 'x'), g('B', 'x')] },
      { detail: 'y', items: [g('C', 'y')] },
    ])
  })
})
