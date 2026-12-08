import { describe, expect, it } from 'vitest'
import { parseReadings } from '../readings/reading.ts'
import { TEST_READING_JSON } from '../readings/testReading.ts'
import {
  emptyReading,
  fromLegacyReading,
  parseReadingContent,
  toReading,
  validateReading,
  wordPinyinProblem,
  type ReadingContent,
  type ReadingContentSentence,
} from './reading.ts'

function sentence(text: string, pinyin: string, vi = 'Dịch'): ReadingContentSentence {
  return { words: [{ text, pinyin, meaning: { vi: 'nghĩa', en: 'meaning' } }, { text: '。' }], translation: { vi } }
}

const full: ReadingContent = {
  title: sentence('你好', 'nǐ hǎo', 'Xin chào'),
  level: 2,
  tags: ['daily'],
  book: 'Book',
  unit: '3',
  position: 1,
  paragraphs: [
    { speaker: sentence('老师', 'lǎo shī'), sentences: [sentence('我忙', 'wǒ máng'), sentence('快点儿', 'kuài diǎn r')] },
  ],
  questions: [sentence('你忙吗', 'nǐ máng ma')],
  vocabulary: [{ text: '价格', pinyin: 'jià gé', meaning: { vi: 'giá' } }],
}

function valid(): ReadingContent {
  return {
    ...emptyReading(),
    title: sentence('你好', 'nǐ hǎo'),
    paragraphs: [{ sentences: [sentence('我忙', 'wǒ máng')] }],
  }
}

describe('parseReadingContent', () => {
  it('keeps a complete reading as it is', () => {
    expect(parseReadingContent(JSON.parse(JSON.stringify(full)))).toEqual(full)
  })

  it('drops malformed words, sentences and paragraphs', () => {
    const data = {
      title: { words: [{ text: '好', pinyin: 'hǎo' }, 5, { pinyin: 'x' }], translation: { vi: 'T' } },
      paragraphs: [
        { sentences: [{ words: [], translation: { vi: 'a' } }, { words: [], translation: 'bad' }, 'x'] },
        'nope',
      ],
    }
    expect(parseReadingContent(data)).toEqual({
      ...emptyReading(),
      title: { words: [{ text: '好', pinyin: 'hǎo' }], translation: { vi: 'T' } },
      paragraphs: [{ sentences: [{ words: [], translation: { vi: 'a' } }] }],
    })
  })

  it('returns null for a bad title or paragraphs', () => {
    expect(parseReadingContent(null)).toBeNull()
    expect(parseReadingContent({ title: 'x', paragraphs: [] })).toBeNull()
    expect(parseReadingContent({ title: full.title })).toBeNull()
  })

  it('nulls a level outside 1-6 and defaults tags', () => {
    const parsed = parseReadingContent({ title: full.title, paragraphs: [], level: 9 })
    expect(parsed?.level).toBeNull()
    expect(parsed?.tags).toEqual([])
  })

  it('does not reject a missing vi', () => {
    const parsed = parseReadingContent({ title: { words: [], translation: { vi: '' } }, paragraphs: [] })
    expect(parsed).not.toBeNull()
  })
})

describe('wordPinyinProblem', () => {
  it('classifies words', () => {
    expect(wordPinyinProblem({ text: '。' })).toBeNull()
    expect(wordPinyinProblem({ text: '你' })).toBe('missing')
    expect(wordPinyinProblem({ text: '快点儿', pinyin: 'kuài diǎn r' })).toBeNull()
    expect(wordPinyinProblem({ text: '快点儿', pinyin: 'kuài diǎn' })).toBe('mismatch')
  })
})

describe('validateReading', () => {
  it('accepts a complete reading', () => {
    expect(validateReading(valid())).toEqual({ errors: [], warnings: [] })
    expect(validateReading(full).errors).toEqual([])
  })

  it('reports the title and paragraph errors', () => {
    const content = { ...valid(), title: { words: [{ text: 'abc' }], translation: { vi: ' ' } }, paragraphs: [] }
    expect(validateReading(content).errors).toEqual([
      'Thiếu tiêu đề tiếng Trung',
      'Thiếu bản dịch tiếng Việt của tiêu đề',
      'Cần ít nhất một đoạn',
    ])
  })

  it('reports a paragraph without sentences', () => {
    const content = valid()
    content.paragraphs = [{ sentences: [sentence('我忙', 'wǒ máng')] }, { sentences: [] }]
    expect(validateReading(content).errors).toEqual(['Đoạn 2 chưa có câu nào'])
  })

  it('reports a sentence without vi by paragraph and sentence number', () => {
    const content = valid()
    content.paragraphs = [{ sentences: [sentence('我忙', 'wǒ máng'), sentence('你忙', 'nǐ máng', '')] }]
    expect(validateReading(content).errors).toEqual(['Đoạn 1 câu 2 thiếu bản dịch tiếng Việt'])
  })

  it('reports missing and mismatched pinyin, once per word', () => {
    const content = valid()
    content.paragraphs = [
      { sentences: [{ words: [{ text: '你' }, { text: '快点儿', pinyin: 'kuài diǎn' }], translation: { vi: 'x' } }] },
    ]
    content.vocabulary = [{ text: '价格' }, { text: '价格', pinyin: 'jià' }]
    expect(validateReading(content).errors).toEqual([
      '"你" thiếu pinyin',
      '"快点儿" có 3 chữ Hán nhưng pinyin có 2 âm tiết',
      'Từ mới "价格" thiếu pinyin',
      '"价格" có 2 chữ Hán nhưng pinyin có 1 âm tiết',
    ])
  })

  it('accepts erhua with its own syllable', () => {
    const content = valid()
    content.paragraphs = [{ sentences: [sentence('快点儿', 'kuài diǎn r')] }]
    expect(validateReading(content).errors).toEqual([])
  })

  it('warns about meanings, questions and speakers, only when there are some', () => {
    const content = valid()
    content.title = { words: [{ text: '你好', pinyin: 'nǐ hǎo' }], translation: { vi: 'T' } }
    content.paragraphs = [{ speaker: sentence('老师', 'lǎo shī', ''), sentences: [sentence('我忙', 'wǒ máng')] }]
    content.questions = [sentence('你忙吗', 'nǐ máng ma', '')]
    content.vocabulary = [{ text: '价格', pinyin: 'jià gé' }]
    const { errors, warnings } = validateReading(content)
    expect(errors).toEqual([])
    expect(warnings).toEqual([
      '2 từ chưa có nghĩa tiếng Việt',
      '1 câu hỏi chưa có bản dịch tiếng Việt',
      '1 người nói chưa có bản dịch tiếng Việt',
    ])
  })
})

describe('toReading', () => {
  it('picks vi, falling back to en, and drops empty fields', () => {
    const content = valid()
    content.title = { words: [{ text: '你好', pinyin: 'nǐ hǎo', meaning: { vi: '', en: 'hello' } }, { text: '。', meaning: { vi: '' } }], translation: { vi: '', en: 'Hi' } }
    const reading = toReading(content, 'vi')
    expect(reading.title).toEqual({ words: [{ text: '你好', pinyin: 'nǐ hǎo', meaning: 'hello' }, { text: '。' }], translation: 'Hi' })
    expect(reading).not.toHaveProperty('level')
    expect(reading).not.toHaveProperty('questions')
    expect(reading).not.toHaveProperty('vocabulary')
    expect(reading).not.toHaveProperty('book')
  })

  it('uses en when asked, falling back to vi', () => {
    const reading = toReading({ ...full, title: { words: [], translation: { vi: 'Xin chào', en: 'Hello' } }, vocabulary: [{ text: '价格', meaning: { vi: 'giá' } }] }, 'en')
    expect(reading.title.translation).toBe('Hello')
    expect(reading.vocabulary?.[0]?.meaning).toBe('giá')
  })

  it('keeps the optional fields that are set', () => {
    const reading = toReading(full, 'vi')
    expect(reading).toMatchObject({ book: 'Book', unit: '3', level: 2, position: 1, tags: ['daily'] })
    expect(reading.vocabulary).toEqual([{ text: '价格', pinyin: 'jià gé', meaning: 'giá' }])
    expect(reading.paragraphs[0]?.speaker?.translation).toBe('Dịch')
  })
})

describe('fromLegacyReading', () => {
  it('turns strings into english texts and misses the vi', () => {
    const legacy = parseReadings(TEST_READING_JSON)[0]!
    const content = fromLegacyReading(legacy)
    expect(content.title.translation).toEqual({ vi: '', en: 'I like "fast"' })
    expect(content).toMatchObject({ book: 'Test Book', unit: '2', position: 1, level: 4, tags: [] })
    expect(validateReading(content).errors).toContain('Thiếu bản dịch tiếng Việt của tiêu đề')
  })

  it('drops a level that is not an integer from 1 to 6', () => {
    const legacy = parseReadings(TEST_READING_JSON)[0]!
    expect(fromLegacyReading({ ...legacy, level: 9 }).level).toBeNull()
    expect(fromLegacyReading({ ...legacy, level: 2.5 }).level).toBeNull()
    expect(fromLegacyReading({ ...legacy, level: 6 }).level).toBe(6)
  })
})
