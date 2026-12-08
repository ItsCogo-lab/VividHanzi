import { describe, expect, it } from 'vitest'
import { emptyReading } from '../content/reading.ts'
import type { PublishedContent } from '../content/types.ts'
import { listPublishedReadings, sortReadings } from './usePublishedReadings.ts'

function reading(slug: string, title: string, level: number | null, retired = false): PublishedContent {
  return {
    contentId: slug,
    kind: 'reading',
    slug,
    version: 1,
    retired,
    data: {
      ...emptyReading(),
      level,
      title: { words: [{ text: title }], translation: { vi: title } },
      paragraphs: [{ sentences: [{ words: [{ text: title }], translation: { vi: title } }] }],
    },
  }
}

describe('listPublishedReadings', () => {
  it('keeps readings, retired included, and skips other kinds and broken data', () => {
    const items: PublishedContent[] = [
      reading('a', '甲', 1),
      reading('b', '乙', 2, true),
      { contentId: 'g', kind: 'grammar', slug: 'g', version: 1, retired: false, data: {} },
      { contentId: 'x', kind: 'reading', slug: 'x', version: 1, retired: false, data: { nope: true } },
    ]
    const list = listPublishedReadings(items, 'vi')
    expect(list.map((entry) => [entry.slug, entry.retired])).toEqual([
      ['a', false],
      ['b', true],
    ])
    expect(list[0]?.reading.level).toBe(1)
  })
})

describe('sortReadings', () => {
  it('sorts by HSK level, readings without level last, then by title', () => {
    const list = listPublishedReadings([
      reading('none', '无', null),
      reading('three', '三', 3),
      reading('one-b', '好', 1),
      reading('one-a', '爱', 1),
    ], 'vi')
    expect(sortReadings(list).map((entry) => entry.slug)).toEqual(['one-a', 'one-b', 'three', 'none'])
  })
})
