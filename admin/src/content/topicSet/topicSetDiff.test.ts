import { describe, expect, it } from 'vitest'
import type { TopicSetContent } from '../../../../src/features/content/topicSet.ts'
import { diffTopicSet } from './topicSetDiff.ts'

const base: TopicSetContent = {
  name: { vi: 'Đồ ăn', en: 'Food' },
  description: { vi: 'Món ăn hằng ngày', en: 'Everyday food' },
  icon: '🍜',
  itemIds: ['word:爸爸', 'word:谢谢', 'char:人'],
  meanings: { 'word:爸爸': { vi: 'bố' }, 'word:谢谢': { vi: 'cảm ơn', en: 'thanks' } },
}

const change = (patch: Partial<TopicSetContent>): TopicSetContent => ({ ...base, ...patch })

describe('diffTopicSet', () => {
  it('says a set that was never published is new', () => {
    expect(diffTopicSet(null, base)).toEqual(['Bộ mới'])
  })

  it('finds nothing between identical sets', () => {
    expect(diffTopicSet(base, structuredClone(base))).toEqual([])
  })

  it('treats a missing English text like an empty one', () => {
    expect(diffTopicSet(change({ name: { vi: 'Đồ ăn' } }), change({ name: { vi: 'Đồ ăn', en: '' } }))).toEqual([])
  })

  it.each([
    ['Tên (vi)', change({ name: { vi: 'Món ăn', en: 'Food' } })],
    ['Tên (en)', change({ name: { vi: 'Đồ ăn', en: 'Dishes' } })],
    ['Mô tả (vi)', change({ description: { vi: 'Khác', en: 'Everyday food' } })],
    ['Mô tả (en)', change({ description: { vi: 'Món ăn hằng ngày' } })],
    ['Biểu tượng', change({ icon: '🍚' })],
  ])('reports %s', (label, draft) => {
    expect(diffTopicSet(base, draft)).toEqual([label])
  })

  it('counts added and removed words', () => {
    expect(diffTopicSet(base, change({ itemIds: ['word:爸爸', 'word:谢谢', 'char:人', 'word:妈妈', 'word:我'] }))).toEqual([
      'Thêm 2 từ',
    ])
    expect(diffTopicSet(base, change({ itemIds: ['word:爸爸'] }))).toEqual(['Bỏ 2 từ'])
  })

  it('reports a new order of the words kept', () => {
    expect(diffTopicSet(base, change({ itemIds: ['word:谢谢', 'word:爸爸', 'char:人'] }))).toEqual(['Đổi thứ tự từ'])
    // Removing a word alone does not reorder the others
    expect(diffTopicSet(base, change({ itemIds: ['word:爸爸', 'char:人'] }))).toEqual(['Bỏ 1 từ'])
  })

  it('counts the words whose meaning changed', () => {
    expect(
      diffTopicSet(
        base,
        change({ meanings: { 'word:爸爸': { vi: 'ba' }, 'word:谢谢': { vi: 'cảm ơn' }, 'char:人': { vi: 'người' } } }),
      ),
    ).toEqual(['Nghĩa của 3 từ'])
  })

  it('lists every change in a fixed order', () => {
    expect(
      diffTopicSet(base, {
        name: { vi: 'Món ăn' },
        description: base.description,
        icon: '🍚',
        itemIds: ['char:人', 'word:爸爸', 'word:我'],
        meanings: base.meanings,
      }),
    ).toEqual(['Tên (vi)', 'Tên (en)', 'Biểu tượng', 'Thêm 1 từ', 'Bỏ 1 từ', 'Đổi thứ tự từ'])
  })
})
