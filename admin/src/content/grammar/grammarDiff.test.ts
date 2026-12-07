import { describe, expect, it } from 'vitest'
import type { GrammarContent } from '../../../../src/features/content/grammar.ts'
import { diffGrammar } from './grammarDiff.ts'

const base: GrammarContent = {
  word: '了',
  pinyin: 'le',
  alsoShownOn: [],
  title: { vi: 'Trợ từ 了', en: 'The particle 了' },
  pattern: 'V + 了',
  explanation: { vi: 'Hành động đã xong', en: 'A completed action' },
  examples: [
    { tatoebaId: 1, zh: '我吃了。', author: 'tom', translation: { vi: '', en: 'I ate.' } },
    { zh: '他来了。', translation: { vi: 'Anh ấy đến rồi.' } },
  ],
  reference: { title: 'Chinese Grammar Wiki', url: 'https://example.com/le' },
}

const diff = (patch: Partial<GrammarContent>) => diffGrammar(base, { ...base, ...patch })

describe('diffGrammar', () => {
  it('calls a never-published note new', () => {
    expect(diffGrammar(null, base)).toEqual(['Ghi chú mới'])
  })

  it('finds nothing when the draft is the same', () => {
    expect(diffGrammar(base, structuredClone(base))).toEqual([])
  })

  it('labels each changed field', () => {
    expect(diff({ word: '过' })).toEqual(['Từ'])
    expect(diff({ pinyin: 'liǎo' })).toEqual(['Pinyin'])
    expect(diff({ alsoShownOn: ['了了'] })).toEqual(['Từ liên quan'])
    expect(diff({ title: { vi: 'Khác', en: 'The particle 了' } })).toEqual(['Tiêu đề (vi)'])
    expect(diff({ title: { vi: 'Trợ từ 了' } })).toEqual(['Tiêu đề (en)'])
    expect(diff({ pattern: 'V + 了 + O' })).toEqual(['Mẫu câu'])
    expect(diff({ explanation: { vi: 'Khác', en: 'A completed action' } })).toEqual(['Giải thích (vi)'])
    expect(diff({ explanation: { vi: 'Hành động đã xong', en: 'Other' } })).toEqual(['Giải thích (en)'])
    expect(diff({ reference: null })).toEqual(['Liên kết tham khảo'])
    expect(diff({ reference: { title: 'Chinese Grammar Wiki', url: 'https://example.com/other' } })).toEqual([
      'Liên kết tham khảo',
    ])
  })

  it('counts added and removed examples', () => {
    const added = { zh: '我看了。', translation: { vi: 'Tôi xem rồi.' } }
    expect(diff({ examples: [...base.examples, added, { zh: '下雨了。', translation: { vi: 'Mưa rồi.' } }] })).toEqual([
      'Thêm 2 ví dụ',
    ])
    expect(diff({ examples: [base.examples[1]!] })).toEqual(['Bỏ 1 ví dụ'])
  })

  it('matches Tatoeba examples by id and the others by sentence', () => {
    const [tatoeba, own] = base.examples as [GrammarContent['examples'][number], GrammarContent['examples'][number]]
    // A Vietnamese translation added to a Tatoeba sentence edits it
    expect(diff({ examples: [{ ...tatoeba, translation: { vi: 'Tôi ăn rồi.', en: 'I ate.' } }, own] })).toEqual([
      'Sửa ví dụ',
    ])
    expect(diff({ examples: [tatoeba, { ...own, translation: { vi: 'Anh ta tới rồi.' } }] })).toEqual(['Sửa ví dụ'])
    // A teacher's sentence rewritten is another example
    expect(diff({ examples: [tatoeba, { ...own, zh: '他走了。' }] })).toEqual(['Thêm 1 ví dụ', 'Bỏ 1 ví dụ'])
  })

  it('notices examples kept but reordered', () => {
    const [tatoeba, own] = base.examples as [GrammarContent['examples'][number], GrammarContent['examples'][number]]
    expect(diff({ examples: [own, tatoeba] })).toEqual(['Đổi thứ tự ví dụ'])
    // Adding or removing an example alone does not reorder the others
    const added = { zh: '我看了。', translation: { vi: 'Tôi xem rồi.' } }
    expect(diff({ examples: [added, tatoeba, own] })).toEqual(['Thêm 1 ví dụ'])
    expect(diff({ examples: [own] })).toEqual(['Bỏ 1 ví dụ'])
  })

  it('lists a reorder after removals and before edits', () => {
    const [tatoeba, own] = base.examples as [GrammarContent['examples'][number], GrammarContent['examples'][number]]
    const third = { zh: '我看了。', translation: { vi: 'Tôi xem rồi.' } }
    const published = { ...base, examples: [tatoeba, own, third] }
    const added = { zh: '下雨了。', translation: { vi: 'Mưa rồi.' } }
    const draft = { ...base, examples: [{ ...third, translation: { vi: 'Tôi đã xem.' } }, added, tatoeba] }
    expect(diffGrammar(published, draft)).toEqual(['Thêm 1 ví dụ', 'Bỏ 1 ví dụ', 'Đổi thứ tự ví dụ', 'Sửa ví dụ'])
  })
})
