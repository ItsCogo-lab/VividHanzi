import { describe, expect, it } from 'vitest'
import { emptyCourse, newLessonId, parseCourseContent, validateCourse, type CourseContent, type LessonContent } from './course.ts'
import { emptyReading } from './reading.ts'

function lesson(id: string, extra: Partial<LessonContent> = {}): LessonContent {
  return {
    id,
    title: { vi: 'Bài', en: 'Lesson' },
    words: ['word:你好'],
    meanings: { 'word:你好': { vi: 'xin chào' } },
    grammar: ['le-completion'],
    sentences: [{ words: [{ text: '你好', pinyin: 'nǐ hǎo' }, { text: '。' }], translation: { vi: 'Xin chào.' }, blank: 0 }],
    dialogue: null,
    questions: [{ prompt: { vi: 'Hỏi' }, options: [{ vi: 'A' }, { vi: 'B' }], answer: 1 }],
    ...extra,
  }
}

function course(l: LessonContent = lesson('l1')): CourseContent {
  return { title: { vi: 'Khoá' }, description: { vi: 'Mô tả' }, level: 1, chapters: [{ id: 'c1', title: { vi: 'Chương' }, lessons: [l] }] }
}

describe('parseCourseContent', () => {
  it('keeps a full course unchanged', () => {
    const full = course(lesson('l1', { dialogue: { ...emptyReading(), title: { words: [], translation: { vi: 'T' } } } }))
    expect(parseCourseContent(JSON.parse(JSON.stringify(full)))).toEqual(full)
  })
  it('parses without vi text', () => {
    expect(parseCourseContent(emptyCourse())).toEqual(emptyCourse())
  })
  it('rejects bad title or chapters', () => {
    expect(parseCourseContent({ ...course(), title: 'x' })).toBeNull()
    expect(parseCourseContent({ ...course(), chapters: {} })).toBeNull()
    expect(parseCourseContent(null)).toBeNull()
  })
  it('drops chapters and lessons without or with duplicate ids', () => {
    const data = {
      ...course(),
      chapters: [
        { id: 'c1', title: { vi: 'a' }, lessons: [lesson('l1'), lesson('l1'), { ...lesson('x'), id: 5 }] },
        { id: 'c1', title: { vi: 'b' }, lessons: [] },
        { title: { vi: 'c' }, lessons: [] },
        { id: 'c2', title: { vi: 'd' }, lessons: [lesson('l1'), lesson('l2')] },
      ],
    }
    const parsed = parseCourseContent(data)
    expect(parsed?.chapters.map((c) => c.id)).toEqual(['c1', 'c2'])
    expect(parsed?.chapters[0]?.lessons.map((l) => l.id)).toEqual(['l1'])
    expect(parsed?.chapters[1]?.lessons.map((l) => l.id)).toEqual(['l2'])
  })
  it('drops bad questions, blanks, words, grammar; bad dialogue drops the lesson', () => {
    const bad = lesson('l1', {
      questions: [
        { prompt: { vi: 'a' }, options: [{ vi: 'A' }, { vi: 'B' }], answer: 2 },
        { prompt: { vi: 'a' }, options: [{ vi: 'A' }, { vi: 'B' }], answer: 0.5 },
        { prompt: { vi: 'a' }, options: [{ vi: 'A' }], answer: 0 },
        { prompt: { vi: 'ok' }, options: [{ vi: 'A' }, { vi: 'B' }], answer: 0 },
      ],
      sentences: [{ words: [{ text: '你' }], translation: { vi: 'x' }, blank: 3 }],
      words: ['word:你', 'x:bad', 'char:好'] as never,
      grammar: ['ok-slug', 'Bad Slug'],
    })
    const parsed = parseCourseContent(course(bad))?.chapters[0]?.lessons[0]
    expect(parsed?.questions.map((q) => q.prompt.vi)).toEqual(['ok'])
    expect(parsed?.sentences[0]).not.toHaveProperty('blank')
    expect(parsed?.words).toEqual(['word:你', 'char:好'])
    expect(parsed?.grammar).toEqual(['ok-slug'])
    expect(parseCourseContent(course(lesson('l1', { dialogue: 5 as never })))?.chapters[0]?.lessons).toEqual([])
  })
})

describe('validateCourse', () => {
  it('accepts a valid course', () => {
    expect(validateCourse(course())).toEqual({ errors: [], warnings: [] })
  })
  it('reports missing course parts', () => {
    expect(validateCourse(emptyCourse()).errors).toEqual(['Thiếu tên khoá học tiếng Việt', 'Cần ít nhất một chương'])
  })
  it('reports chapter and lesson errors', () => {
    const c = course(lesson('l1', { title: { vi: ' ' }, words: [], meanings: undefined }))
    c.chapters[0]!.title = { vi: '' }
    c.chapters.push({ id: 'c2', title: { vi: 'x' }, lessons: [] })
    expect(validateCourse(c).errors).toEqual([
      'Chương 1 thiếu tên tiếng Việt',
      'Chương 1 bài 1 thiếu tên tiếng Việt',
      'Chương 1 bài 1 chưa có từ mới nào',
      'Chương 2 chưa có bài nào',
    ])
  })
  it('reports sentence, question and dialogue errors', () => {
    const l = lesson('l1', {
      sentences: [{ words: [{ text: '你好' }], translation: { vi: '' } }],
      questions: [{ prompt: { vi: 'a' }, options: [{ vi: 'A' }, { vi: '' }], answer: 0 }],
      dialogue: emptyReading(),
    })
    const errors = validateCourse(course(l)).errors
    expect(errors).toContain('Chương 1 bài 1 câu mẫu 1 thiếu bản dịch tiếng Việt')
    expect(errors).toContain('Chương 1 bài 1 câu mẫu 1: "你好" thiếu pinyin')
    expect(errors).toContain('Chương 1 bài 1 câu hỏi 1 thiếu nội dung tiếng Việt')
    expect(errors).toContain('Chương 1 bài 1 hội thoại: Cần ít nhất một đoạn')
  })
  it('warns about words without Vietnamese meaning', () => {
    const l = lesson('l1', { words: ['word:你好', 'char:我'], meanings: { 'word:你好': { vi: '' } } })
    expect(validateCourse(course(l)).warnings).toEqual(['2 từ chưa có nghĩa tiếng Việt'])
  })
})

describe('newLessonId', () => {
  it('is 8 chars of [a-z0-9] and avoids existing ids', () => {
    const seen = new Set<string>()
    for (let i = 0; i < 50; i++) {
      const id = newLessonId(seen)
      expect(id).toMatch(/^[a-z0-9]{8}$/)
      expect(seen.has(id)).toBe(false)
      seen.add(id)
    }
  })
})
