import { describe, expect, it } from 'vitest'
import type { ReadingContent, ReadingContentSentence } from '../../../../src/features/content/reading.ts'
import { diffReading } from './readingDiff.ts'

const sentence = (text: string, vi: string): ReadingContentSentence => ({
  words: [{ text, pinyin: 'nǐ', meaning: { vi: 'bạn' } }],
  translation: { vi },
})

const base: ReadingContent = {
  title: sentence('你', 'Bạn'),
  level: 1,
  tags: ['a'],
  book: 'B',
  unit: '1',
  position: 1,
  paragraphs: [{ sentences: [sentence('你', 'Bạn'), sentence('我', 'Tôi')] }, { speaker: sentence('他', 'Anh'), sentences: [sentence('好', 'Tốt')] }],
  questions: [sentence('吗', 'Không?')],
  vocabulary: [{ text: '你', pinyin: 'nǐ' }],
}

const diff = (patch: Partial<ReadingContent>) => diffReading(base, { ...base, ...patch })

describe('diffReading', () => {
  it('calls a never-published reading new', () => {
    expect(diffReading(null, base)).toEqual(['Bài đọc mới'])
  })

  it('finds nothing when the draft is the same', () => {
    expect(diffReading(base, structuredClone(base))).toEqual([])
  })

  it('labels the title, its translation and the metadata', () => {
    expect(diff({ title: sentence('我', 'Bạn') })).toEqual(['Tiêu đề'])
    expect(diff({ title: sentence('你', 'Tôi') })).toEqual(['Bản dịch tiêu đề'])
    expect(diff({ level: 2 })).toEqual(['Cấp HSK'])
    expect(diff({ tags: ['b'] })).toEqual(['Tag'])
    expect(diff({ unit: '2' })).toEqual(['Sách / bài'])
    expect(diff({ book: 'C', position: 3 })).toEqual(['Sách / bài'])
  })

  it('counts sentences added, removed and edited by position', () => {
    const [first, second] = base.paragraphs
    expect(diff({ paragraphs: [{ sentences: [...first!.sentences, sentence('们', 'Chúng')] }, second!] })).toEqual(['Thêm 1 câu'])
    expect(diff({ paragraphs: [{ sentences: [first!.sentences[0]!] }, second!] })).toEqual(['Bỏ 1 câu'])
    expect(diff({ paragraphs: [{ sentences: [first!.sentences[0]!, sentence('我', 'Mình')] }, second!] })).toEqual(['Sửa 1 câu'])
    expect(diff({ paragraphs: [first!, { speaker: sentence('他', 'Ông'), sentences: second!.sentences }] })).toEqual(['Sửa 1 câu'])
  })

  it('sees a changed word meaning as an edited sentence', () => {
    const changed = { words: [{ text: '你', pinyin: 'nǐ', meaning: { vi: 'anh' } }], translation: { vi: 'Bạn' } }
    expect(diff({ paragraphs: [{ sentences: [changed, base.paragraphs[0]!.sentences[1]!] }, base.paragraphs[1]!] })).toEqual(['Sửa 1 câu'])
  })

  it('labels questions and vocabulary', () => {
    expect(diff({ questions: [sentence('吗', 'Có không?')] })).toEqual(['Câu hỏi'])
    expect(diff({ vocabulary: [{ text: '你', pinyin: 'nǐ', meaning: { vi: 'bạn' } }] })).toEqual(['Từ mới'])
  })
})
