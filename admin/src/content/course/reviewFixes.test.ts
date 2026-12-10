import { describe, expect, it } from 'vitest'
import type { CourseContent, LessonContent } from '../../../../src/features/content/course.ts'
import { applyPinyin, grammarDraft, grammarNoteRequest, pinyinTargets } from './reviewFixes.ts'
import type { ReviewItem } from './pdfImport/buildLesson.ts'
import { reviewKey } from './pdfImport/importRecord.ts'

const sentence = (...words: { text: string; pinyin?: string }[]) => ({ words, translation: { vi: '' } })
const lesson: LessonContent = {
  id: 'l1',
  title: { vi: 'Một' },
  words: [],
  grammar: [],
  sentences: [sentence({ text: '长', pinyin: 'cháng' }, { text: '大' })],
  dialogue: {
    title: sentence({ text: '你好' }),
    paragraphs: [{ speaker: sentence({ text: '小明' }), sentences: [sentence({ text: '长', pinyin: 'zhǎng' })] }],
    questions: [],
    vocabulary: [],
  } as unknown as LessonContent['dialogue'],
  questions: [],
}
const course: CourseContent = { title: { vi: 'K' }, description: { vi: '' }, level: null, chapters: [{ id: 'c', title: { vi: 'C' }, lessons: [lesson] }] }
const item = (detail: string, lessonId = 'l1'): ReviewItem => ({ lessonId, kind: 'uncertain_pinyin', detail })

describe('pinyinTargets', () => {
  it('asks for every word equal to the detail, in sentences and dialogue', () => {
    const { asks, byItem } = pinyinTargets(course, [item('长')])
    expect(asks).toEqual([
      { id: 'l1|s0|0', zh: '长', context: '长大' },
      { id: 'l1|p0-0|0', zh: '长', context: '长' },
    ])
    expect(byItem.get(reviewKey(item('长')))).toEqual(['l1|s0|0', 'l1|p0-0|0'])
  })

  it('asks for the words lacking pinyin of a whole sentence, speaker or title', () => {
    const { asks } = pinyinTargets(course, [item('长大'), item('小明'), item('你好')])
    expect(asks.map((a) => a.id)).toEqual(['l1|s0|1', 'l1|p0-speaker|0', 'l1|title|0'])
  })

  it('skips a lesson no longer in the course', () => {
    const { asks, byItem } = pinyinTargets(course, [item('长', 'gone')])
    expect(asks).toEqual([])
    expect(byItem.size).toBe(0)
  })
})

describe('applyPinyin', () => {
  it('sets the pinyin and skips a word that changed since it was asked', () => {
    const asked = new Map([['l1|s0|1', '大'], ['l1|p0-0|0', '短']])
    const { course: next, done } = applyPinyin(course, [{ id: 'l1|s0|1', pinyin: 'dà' }, { id: 'l1|p0-0|0', pinyin: 'duǎn' }], asked)
    expect([...done]).toEqual(['l1|s0|1'])
    expect(next.chapters[0]!.lessons[0]!.sentences[0]!.words[1]!.pinyin).toBe('dà')
    expect(next.chapters[0]!.lessons[0]!.dialogue!.paragraphs[0]!.sentences[0]!.words[0]!.pinyin).toBe('zhǎng')
  })
})

describe('grammarNoteRequest', () => {
  const sent = (zh: string, vi: string) => ({ words: [{ text: zh }], translation: { vi } })
  const many: LessonContent = { ...lesson, sentences: [...Array.from({ length: 8 }, (_, i) => sent(`句${i}`, `câu ${i}`)), sent('无', '')] }
  const c: CourseContent = { ...course, level: 2, chapters: [{ id: 'c', title: { vi: 'C' }, lessons: [many] }] }

  it('takes the point, the level and at most 6 sentences that have vi', () => {
    const req = grammarNoteRequest(c, [{ lessonId: 'l1', kind: 'unmatched_grammar', detail: 'Câu hỏi 吗' }])
    expect(req.point).toBe('Câu hỏi 吗')
    expect(req.level).toBe(2)
    expect(req.examples).toHaveLength(6)
    expect(req.examples[0]).toEqual({ zh: '句0', vi: 'câu 0' })
    expect(req.examples.some((e) => e.zh === '无')).toBe(false)
  })

  it('puts first the sentences, dialogue included, that use the hanzi the point names', () => {
    const turn = { speaker: sent('A', 'A'), sentences: [sent('您贵姓？', 'Ông họ gì?')] }
    const l: LessonContent = { ...many, dialogue: { ...lesson.dialogue!, paragraphs: [turn] } }
    const req = grammarNoteRequest({ ...c, chapters: [{ id: 'c', title: { vi: 'C' }, lessons: [l] }] }, [
      { lessonId: 'l1', kind: 'unmatched_grammar', detail: 'Cách dùng 贵姓 và 请问' },
    ])
    expect(req.examples[0]).toEqual({ zh: '您贵姓？', vi: 'Ông họ gì?' })
    expect(req.examples).toHaveLength(6)
  })

  it('leaves out sentences the server would refuse (zh over 100, vi over 300)', () => {
    const l: LessonContent = { ...lesson, sentences: [sent('长'.repeat(101), 'a'), sent('好', 'b'.repeat(301)), sent('行', 'ok')] }
    const req = grammarNoteRequest({ ...c, chapters: [{ id: 'c', title: { vi: 'C' }, lessons: [l] }] }, [{ lessonId: 'l1', kind: 'unmatched_grammar', detail: 'x' }])
    expect(req.examples).toEqual([{ zh: '行', vi: 'ok' }])
  })
})

describe('grammarDraft', () => {
  it('maps the fields and stores the pinyin toneless', () => {
    expect(
      grammarDraft({ slug: 'ma', word: '吗', pinyin: 'Mā', title: 'Câu hỏi', pattern: 'S + 吗', explanation: 'Giải thích', examples: [{ zh: '你好吗', vi: 'Khoẻ không' }] }),
    ).toEqual({
      word: '吗',
      pinyin: 'ma',
      alsoShownOn: [],
      title: { vi: 'Câu hỏi' },
      pattern: 'S + 吗',
      explanation: { vi: 'Giải thích' },
      examples: [{ zh: '你好吗', translation: { vi: 'Khoẻ không' } }],
      reference: null,
    })
  })
})
