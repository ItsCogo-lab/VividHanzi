import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { CourseContent, CourseIssue } from '../../../../src/features/content/course.ts'
import { text } from '../../text.ts'
import type { ReviewItem } from './pdfImport/buildLesson.ts'
import type { LessonStatus } from './courseStatus.ts'
import { CourseChecks } from './CourseChecks.tsx'

const lesson = (id: string, vi: string) => ({ id, title: { vi }, words: [], grammar: [], sentences: [], dialogue: null, questions: [] })
const course: CourseContent = {
  title: { vi: 'K' },
  description: { vi: '' },
  level: null,
  chapters: [{ id: 'ch1', title: { vi: 'Chương A' }, lessons: [lesson('l1', 'Một'), lesson('l2', 'Hai')] }],
}
const props = (over: Partial<Parameters<typeof CourseChecks>[0]> = {}) => ({
  course,
  issues: [] as CourseIssue[],
  warnings: [] as string[],
  statuses: new Map<string, LessonStatus>(),
  onToggleSeen: vi.fn(),
  onPick: vi.fn(),
  ...over,
})

describe('CourseChecks', () => {
  it('groups errors by where they are, the open lesson first', async () => {
    const user = userEvent.setup()
    const issues: CourseIssue[] = [
      { message: 'Lỗi khoá' },
      { message: 'Lỗi chương', chapterId: 'ch1' },
      { message: 'Lỗi bài một', chapterId: 'ch1', lessonId: 'l1' },
      { message: 'Lỗi bài hai', chapterId: 'ch1', lessonId: 'l2' },
      { message: 'Lỗi mồ côi', chapterId: 'gone', lessonId: 'gone' },
    ]
    const p = props({ issues, currentLessonId: 'l2' })
    render(<CourseChecks {...p} />)
    expect(screen.getByText(text.course.checks.errorsTitle(5))).toBeInTheDocument()
    const headings = screen.getAllByRole('heading', { level: 4 }).map((h) => h.textContent)
    expect(headings).toEqual(['Bài 2 · Hai', text.course.checks.courseGroup, 'Chương 1 · Chương A', 'Bài 1 · Một'])
    expect(screen.getByText('Lỗi mồ côi')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Lỗi bài một' }))
    expect(p.onPick).toHaveBeenCalledWith({ type: 'lesson', id: 'l1' })
  })

  it('lists review items, five at first, and marks them seen', async () => {
    const user = userEvent.setup()
    const reviews: ReviewItem[] = Array.from({ length: 7 }, (_, i) => ({ lessonId: 'l1', kind: 'missing_word', detail: `w${i}` }))
    const statuses = new Map<string, LessonStatus>([['l1', { errors: 0, reviews, state: 'review' }]])
    const p = props({ statuses })
    render(<CourseChecks {...p} />)
    expect(screen.getByText(text.course.checks.reviewTitle(7))).toBeInTheDocument()
    expect(screen.getAllByRole('checkbox')).toHaveLength(5)
    await user.click(screen.getByRole('button', { name: 'Xem cả 7 mục' }))
    expect(screen.getAllByRole('checkbox')).toHaveLength(7)
    await user.click(screen.getByRole('checkbox', { name: 'Bài 1 · Một · Từ "w3" không có trong từ điển' }))
    expect(p.onToggleSeen).toHaveBeenCalledWith(reviews[3])
  })

  it('moves the focus to the next item after one is ticked with the keyboard', async () => {
    const user = userEvent.setup()
    const reviews: ReviewItem[] = ['a', 'b'].map((detail) => ({ lessonId: 'l1', kind: 'missing_word', detail }))
    const statuses = new Map<string, LessonStatus>([['l1', { errors: 0, reviews, state: 'review' }]])
    render(<CourseChecks {...props({ statuses })} />)
    const [first, second] = screen.getAllByRole('checkbox')
    first!.focus()
    await user.keyboard(' ')
    expect(second).toHaveFocus()
    await user.keyboard(' ')
    expect(first).toHaveFocus()
  })

  it('shows the valid line when nothing is left', () => {
    render(<CourseChecks {...props()} />)
    expect(screen.getByText(text.topicSet.valid)).toBeInTheDocument()
    expect(screen.queryByRole('checkbox')).toBeNull()
  })
})
