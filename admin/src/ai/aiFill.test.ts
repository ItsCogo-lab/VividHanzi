import { describe, expect, it } from 'vitest'
import { emptyReading, type ReadingContent } from '../../../src/features/content/reading.ts'
import { emptyTopicSet } from '../../../src/features/content/topicSet.ts'
import { LIMITS } from '../../../supabase/functions/ai-fill/request.ts'
import { applyReadingFill, applyTopicSetFill, chunkItems, readingBlanks, topicSetBlanks } from './aiFill.ts'

const reading = (): ReadingContent => ({
  ...emptyReading(),
  title: { words: [{ text: '你好', pinyin: 'nǐ hǎo' }], translation: { vi: '' } },
  paragraphs: [
    {
      speaker: { words: [{ text: '我', pinyin: 'wǒ', meaning: { vi: 'tôi' } }], translation: { vi: 'Tôi' } },
      sentences: [
        { words: [{ text: '我', pinyin: 'wǒ' }, { text: '，' }, { text: '去', pinyin: 'qù', meaning: { vi: ' ' } }], translation: { vi: '' } },
        { words: [{ text: '长'.repeat(101), pinyin: 'x' }], translation: { vi: '' } },
      ],
    },
  ],
  questions: [{ words: [{ text: '谁', pinyin: 'shéi' }], translation: { vi: 'ai' } }],
  vocabulary: [{ text: '朋友', pinyin: 'péngyou' }, { text: '——' }],
})

describe('readingBlanks', () => {
  it('lists blank words and translations with their ids, skipping filled, pinyin-less and too long ones', () => {
    const items = readingBlanks(reading())
    expect(items.map((i) => i.id)).toEqual([
      'title:w0', 'title:t', 'p0-0:w0', 'p0-0:w2', 'p0-0:t', 'q0:w0', 'v0',
    ])
    expect(items.find((i) => i.id === 'p0-0:w0')).toEqual({ id: 'p0-0:w0', zh: '我', pinyin: 'wǒ', context: '我，去' })
    expect(items.find((i) => i.id === 'p0-0:t')).toEqual({ id: 'p0-0:t', zh: '我，去' })
    expect(items.find((i) => i.id === 'v0')).toEqual({ id: 'v0', zh: '朋友', pinyin: 'péngyou' })
  })
})

describe('applyReadingFill', () => {
  it('fills blanks, ignores unknown ids and keeps the first result for an id', () => {
    const { content, filled } = applyReadingFill(reading(), [
      { id: 'title:t', vi: 'Xin chào' },
      { id: 'title:t', vi: 'khác' },
      { id: 'p0-0:w0', vi: 'tôi' },
      { id: 'v0', vi: 'bạn' },
      { id: 'q9:t', vi: 'x' },
      { id: 'nonsense', vi: 'x' },
    ])
    expect(filled).toBe(3)
    expect(content.title.translation.vi).toBe('Xin chào')
    expect(content.paragraphs[0]?.sentences[0]?.words[0]?.meaning?.vi).toBe('tôi')
    expect(content.vocabulary[0]?.meaning?.vi).toBe('bạn')
  })

  it('never overwrites text the teacher typed meanwhile', () => {
    const current = reading()
    current.title.translation.vi = 'Của cô giáo'
    current.vocabulary[0] = { text: '朋友', pinyin: 'péngyou', meaning: { vi: 'bạn bè' } }
    const { content, filled } = applyReadingFill(current, [
      { id: 'title:t', vi: 'AI' },
      { id: 'v0', vi: 'AI' },
    ])
    expect(filled).toBe(0)
    expect(content.title.translation.vi).toBe('Của cô giáo')
    expect(content.vocabulary[0]?.meaning?.vi).toBe('bạn bè')
  })
})

describe('topic sets', () => {
  const content = { ...emptyTopicSet(), itemIds: ['word:a', 'word:b', 'word:c'] as never, meanings: { 'word:b': { vi: 'đã có' } } as never }
  const describe_ = (id: string) => (id === 'word:c' ? undefined : { zh: id.slice(5), pinyin: 'p' })

  it('collects items without a Vietnamese meaning', () => {
    expect(topicSetBlanks(content, describe_)).toEqual([{ id: 'item:word:a', zh: 'a', pinyin: 'p' }])
  })

  it('applies only to blank listed items', () => {
    const { content: next, filled } = applyTopicSetFill(content, [
      { id: 'item:word:a', vi: 'một' },
      { id: 'item:word:b', vi: 'ghi đè' },
      { id: 'item:word:zzz', vi: 'lạ' },
    ])
    expect(filled).toBe(1)
    expect(next.meanings).toEqual({ 'word:a': { vi: 'một' }, 'word:b': { vi: 'đã có' } })
  })
})

describe('chunkItems', () => {
  it('splits 450 items into 3 batches of at most 200', () => {
    const items = Array.from({ length: 450 }, (_, i) => ({ id: `i${i}`, zh: '我' }))
    expect(chunkItems(items).map((b) => b.length)).toEqual([200, 200, 50])
  })

  it('splits further when the total characters exceed the limit', () => {
    const items = Array.from({ length: 150 }, (_, i) => ({ id: `i${i}`, zh: '我', context: 'x'.repeat(300) }))
    const batches = chunkItems(items)
    expect(batches.length).toBeGreaterThan(1)
    for (const b of batches) expect(b.reduce((n, i) => n + i.zh.length + (i.context?.length ?? 0), 0)).toBeLessThanOrEqual(LIMITS.total)
    expect(batches.flat()).toHaveLength(150)
  })
})
