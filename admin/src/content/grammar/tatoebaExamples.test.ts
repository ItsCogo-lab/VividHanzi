import { describe, expect, it } from 'vitest'
import type { ExampleSet, ExampleSentence } from '../../../../src/features/dictionary/types.ts'
import { findTatoebaExamples } from './tatoebaExamples.ts'

const sentence = (tatoebaId: number, zh: string): ExampleSentence => ({
  tatoebaId,
  zh,
  author: `a${tatoebaId}`,
  en: `en${tatoebaId}`,
  translationTatoebaId: tatoebaId + 1000,
  words: [],
})

const set = (...sentences: ExampleSentence[]): ExampleSet => ({
  source: 'Tatoeba',
  license: 'CC BY 2.0 FR',
  exportDate: '2026-09-26',
  sentences,
})

describe('findTatoebaExamples', () => {
  it('keeps sentences containing the main word or another listed word', () => {
    const sets = [set(sentence(1, '我吃了。'), sentence(2, '他来过。'), sentence(3, '你好。'))]
    const ids = findTatoebaExamples(sets, ['了', '过'], 10).map((c) => c.tatoebaId)
    expect(ids).toEqual([1, 2])
  })

  it('returns only the candidate fields', () => {
    const [candidate] = findTatoebaExamples([set(sentence(1, '我吃了。'))], ['了'], 10)
    expect(candidate).toEqual({ tatoebaId: 1, zh: '我吃了。', en: 'en1', author: 'a1' })
  })

  it('drops duplicate ids across levels', () => {
    const sets = [set(sentence(1, '我吃了。')), set(sentence(1, '我吃了。'), sentence(2, '好了。'))]
    expect(findTatoebaExamples(sets, ['了'], 10).map((c) => c.tatoebaId)).toEqual([2, 1])
  })

  it('orders shorter sentences first, then by id', () => {
    const sets = [set(sentence(9, '我吃饭了。'), sentence(5, '好了。'), sentence(3, '好了！'), sentence(7, '他走了。'))]
    expect(findTatoebaExamples(sets, ['了'], 10).map((c) => c.tatoebaId)).toEqual([3, 5, 7, 9])
  })

  it('respects the limit', () => {
    const sets = [set(sentence(1, '了'), sentence(2, '了了'), sentence(3, '了了了'))]
    expect(findTatoebaExamples(sets, ['了'], 2).map((c) => c.tatoebaId)).toEqual([1, 2])
  })

  it('returns nothing for no words or only empty words', () => {
    const sets = [set(sentence(1, '我吃了。'))]
    expect(findTatoebaExamples(sets, [], 10)).toEqual([])
    expect(findTatoebaExamples(sets, ['', ''], 10)).toEqual([])
  })
})
