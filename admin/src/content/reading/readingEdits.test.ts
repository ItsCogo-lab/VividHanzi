import { describe, expect, it } from 'vitest'
import { emptyReading, type ReadingContentSentence } from '../../../../src/features/content/reading.ts'
import { getSentence, mergeWithNext, setWord, splitWord, updateSentence } from './readingEdits.ts'

const sentence = (...words: ReadingContentSentence['words']): ReadingContentSentence => ({
  words,
  translation: { vi: '' },
})

describe('mergeWithNext', () => {
  it('joins text and pinyin and drops the meaning', () => {
    const merged = mergeWithNext(
      sentence({ text: '银', pinyin: 'yín', meaning: { vi: 'bạc' } }, { text: '行', pinyin: 'háng' }),
      0,
    )
    expect(merged.words).toEqual([{ text: '银行', pinyin: 'yín háng' }])
  })

  it('keeps the pinyin of the hanzi when merging with punctuation', () => {
    expect(mergeWithNext(sentence({ text: '好', pinyin: 'hǎo' }, { text: '。' }), 0).words).toEqual([
      { text: '好。', pinyin: 'hǎo' },
    ])
  })

  it('drops the pinyin if a hanzi part has none, and leaves the last word alone', () => {
    expect(mergeWithNext(sentence({ text: '长' }, { text: '行', pinyin: 'xíng' }), 0).words).toEqual([{ text: '长行' }])
    const single = sentence({ text: '好', pinyin: 'hǎo' })
    expect(mergeWithNext(single, 0)).toBe(single)
  })
})

describe('splitWord', () => {
  it('gives each hanzi its syllable, with r on 儿', () => {
    expect(splitWord(sentence({ text: '快点儿', pinyin: 'kuài diǎn r', meaning: { vi: 'nhanh' } }), 0).words).toEqual([
      { text: '快', pinyin: 'kuài' },
      { text: '点', pinyin: 'diǎn' },
      { text: '儿', pinyin: 'r' },
    ])
  })

  it('leaves a one-character word alone', () => {
    const single = sentence({ text: '好', pinyin: 'hǎo' })
    expect(splitWord(single, 0)).toBe(single)
  })
})

describe('setWord', () => {
  it('removes an empty pinyin and an empty meaning', () => {
    const base = sentence({ text: '好', pinyin: 'hǎo', meaning: { vi: 'tốt' } })
    expect(setWord(base, 0, { pinyin: '' }).words[0]).toEqual({ text: '好', meaning: { vi: 'tốt' } })
    expect(setWord(base, 0, { meaning: { vi: '' } }).words[0]).toEqual({ text: '好', pinyin: 'hǎo' })
  })
})

describe('updateSentence', () => {
  it('changes only the sentence of the key', () => {
    const content = {
      ...emptyReading(),
      paragraphs: [{ sentences: [sentence({ text: 'a' }), sentence({ text: 'b' })] }],
    }
    const next = updateSentence(content, 'p0-1', (s) => ({ ...s, translation: { vi: 'x' } }))
    expect(getSentence(next, 'p0-1')?.translation.vi).toBe('x')
    expect(next.paragraphs[0]?.sentences[0]).toBe(content.paragraphs[0]?.sentences[0])
    expect(content.paragraphs[0]?.sentences[1]?.translation.vi).toBe('')
  })
})
