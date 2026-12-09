import { describe, expect, it } from 'vitest'
import type { CourseContent } from '../../../src/features/content/course.ts'
import { courseKind } from './kinds.tsx'

const content: CourseContent = {
  title: { vi: 'Khoá' },
  description: { vi: '' },
  level: 1,
  chapters: [
    {
      id: 'c1',
      title: { vi: 'Chương' },
      lessons: [{ id: 'l1', title: { vi: 'Bài' }, words: ['word:我'], grammar: [], sentences: [], dialogue: null, questions: [] }],
    },
  ],
}

describe('courseKind.locate', () => {
  it('locates a missing dictionary word on its lesson', () => {
    const missing = courseKind.locate(content, () => false).find((issue) => issue.message.includes('không có trong từ điển'))
    expect(missing).toMatchObject({ chapterId: 'c1', lessonId: 'l1' })
  })
  it('validate keeps returning the messages', () => {
    expect(courseKind.validate(content, () => false).errors).toEqual(courseKind.locate(content, () => false).map((i) => i.message))
  })
})
