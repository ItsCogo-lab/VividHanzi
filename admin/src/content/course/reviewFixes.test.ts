import { describe, expect, it } from 'vitest'
import type { CourseContent, LessonContent } from '../../../../src/features/content/course.ts'
import { applyPinyin, pinyinTargets } from './reviewFixes.ts'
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
