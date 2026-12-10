import { describe, expect, it } from 'vitest'
import type { CourseContent, LessonContent, LessonSentence } from '../content/course.ts'
import type { StudyItemId } from '../dictionary/studyItem.ts'
import { splitCourse, splitLesson } from './lessonParts.ts'

const HANZI = '一二三四五六七八九十百千万亿甲乙丙丁戊己庚辛壬癸'
const ids = (n: number) => Array.from(HANZI.slice(0, n), (h) => `word:${h}` as StudyItemId)
const sentence = (text: string, blank?: number): LessonSentence => ({
  words: Array.from(text, (h) => ({ text: h })),
  translation: { vi: text },
  ...(blank === undefined ? {} : { blank }),
})
const dialogue = { title: { words: [], translation: { vi: '' } }, level: null, tags: [], paragraphs: [], questions: [], vocabulary: [] }
const lesson = (n: number, patch: Partial<LessonContent> = {}): LessonContent => ({
  id: 'L',
  title: { vi: 'Chào', en: 'Hi' },
  words: ids(n),
  grammar: ['g1'],
  sentences: [],
  dialogue,
  questions: [{ prompt: { vi: 'q' }, options: [{ vi: 'a' }, { vi: 'b' }], answer: 0 }],
  ...patch,
})

describe('splitLesson', () => {
  it('keeps a lesson of 8 words as it is', () => {
    const l8 = lesson(8)
    expect(splitLesson(l8)).toEqual([l8])
    expect(splitLesson(l8)[0]).toBe(l8)
  })

  it('splits 23 words into 8, 8, 7 with ids and titles', () => {
    const parts = splitLesson(lesson(23))
    expect(parts.map((p) => p.id)).toEqual(['L~1', 'L~2', 'L~3'])
    expect(parts.map((p) => p.words.length)).toEqual([8, 8, 7])
    expect(parts.flatMap((p) => p.words)).toEqual(ids(23))
    expect(parts[1]!.title).toEqual({ vi: 'Chào · Phần 2/3', en: 'Hi · Part 2/3' })
    expect(splitLesson(lesson(9, { title: { vi: 'Chào' } }))[0]!.title).toEqual({ vi: 'Chào · Phần 1/2' })
  })

  it('puts a plain sentence in the part where its last lesson word is introduced', () => {
    // 一 is in part 1, 九 in part 2 (9 words: 5 + 4)
    const parts = splitLesson(lesson(9, { sentences: [sentence('一九。'), sentence('一二')] }))
    expect(parts[0]!.sentences.map((s) => s.translation.vi)).toEqual(['一二'])
    expect(parts[1]!.sentences.map((s) => s.translation.vi)).toEqual(['一九。'])
  })

  it('puts a sentence without lesson words in the last part', () => {
    const parts = splitLesson(lesson(9, { sentences: [sentence('好')] }))
    expect(parts[0]!.sentences).toEqual([])
    expect(parts[1]!.sentences).toHaveLength(1)
  })

  it('puts blank sentences, grammar, dialogue and questions in the last part only', () => {
    const blank = sentence('一二', 0)
    const parts = splitLesson(lesson(17, { sentences: [blank] }))
    for (const p of parts.slice(0, -1)) expect(p).toMatchObject({ grammar: [], dialogue: null, questions: [], sentences: [] })
    expect(parts.at(-1)).toMatchObject({ grammar: ['g1'], dialogue, sentences: [blank] })
    expect(parts.at(-1)!.questions).toHaveLength(1)
  })

  it('copies meanings into every part', () => {
    const meanings = { 'word:一': { vi: 'một' } }
    for (const p of splitLesson(lesson(9, { meanings }))) expect(p.meanings).toEqual(meanings)
  })
})

describe('splitCourse', () => {
  const course = (lessons: LessonContent[]): CourseContent => ({
    title: { vi: 'K' },
    description: { vi: '' },
    level: null,
    chapters: [{ id: 'c', title: { vi: 'C' }, lessons }],
  })
  it('returns the same course when nothing is long', () => {
    const c = course([lesson(3)])
    expect(splitCourse(c)).toBe(c)
  })
  it('replaces a long lesson with its parts in its chapter', () => {
    const short = { ...lesson(2), id: 'S' }
    expect(splitCourse(course([short, lesson(9)])).chapters[0]!.lessons.map((l) => l.id)).toEqual(['S', 'L~1', 'L~2'])
  })
})
