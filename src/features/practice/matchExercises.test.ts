import { describe, expect, it } from 'vitest'
import { hskStudyItems } from '../dictionary/hskDictionary.ts'
import { getStudyItemId } from '../dictionary/studyItem.ts'
import { seededRandom } from '../../test/random.ts'
import { getMeaningLabel, getPinyinLabel } from './choiceExercises.ts'
import { matchMeaningDefinition, matchPinyinDefinition } from './matchExercises.ts'
import { dictionaryMeanings, type MeaningResolver } from '../meanings/resolveMeaning.ts'

const item = hskStudyItems.find((candidate) => candidate.entry.hanzi === '谢谢')!

describe.each([
  ['match-pinyin', matchPinyinDefinition, getPinyinLabel],
  ['match-meaning', matchMeaningDefinition, getMeaningLabel],
] as const)('%s', (_type, definition, label) => {
  it('pairs the item with three others, the same four on both sides', () => {
    const exercise = definition.build(item, hskStudyItems, seededRandom(3), dictionaryMeanings)
    const ids = (items: typeof exercise.items) => items.map(getStudyItemId).toSorted()

    expect(exercise.items).toHaveLength(4)
    expect(exercise.items).toContain(item)
    expect(ids(exercise.answers)).toEqual(ids(exercise.items))
  })

  it('never has two items with the same answer', () => {
    for (let seed = 0; seed < 20; seed++) {
      const exercise = definition.build(item, hskStudyItems, seededRandom(seed), dictionaryMeanings)
      expect(new Set(exercise.items.map((item) => label(item))).size).toBe(4)
    }
  })
})

describe('match-meaning meaning source', () => {
  const set: MeaningResolver = (candidate) =>
    ['谢谢', '学生', '老师', '朋友', '医生'].includes(candidate.entry.hanzi)
      ? { text: `vi ${candidate.entry.hanzi}`, source: 'set', lang: 'vi' }
      : dictionaryMeanings(candidate)

  it('uses only set items when the item has a set meaning and enough others do', () => {
    const exercise = matchMeaningDefinition.build(item, hskStudyItems, seededRandom(3), set)

    expect(exercise.meaningSource).toBe('set')
    expect(exercise.items.every((candidate) => set(candidate).source === 'set')).toBe(true)
  })

  it('falls back to dictionary meanings without enough set items', () => {
    const few: MeaningResolver = (candidate) =>
      candidate === item ? { text: 'cảm ơn', source: 'set', lang: 'vi' } : dictionaryMeanings(candidate)
    const exercise = matchMeaningDefinition.build(item, hskStudyItems, seededRandom(3), few)

    expect(exercise.meaningSource).toBe('dictionary')
    expect(exercise.items).toHaveLength(4)
  })

  it('is always dictionary for match-pinyin', () => {
    expect(matchPinyinDefinition.build(item, hskStudyItems, seededRandom(3), set).meaningSource).toBe('dictionary')
  })
})
