import { describe, expect, it } from 'vitest'
import { seededRandom } from '../../lib/random.ts'
import type { LessonSentence } from '../content/course.ts'
import type { StudyItem } from '../dictionary/studyItem.ts'
import {
  buildFillBlank,
  buildListenChoice,
  buildSentenceOrder,
  isChoiceCorrect,
  isSentenceOrderCorrect,
} from './exercises.ts'
import type { LessonExercise } from './types.ts'

const sentence = (texts: string[], blank?: number): LessonSentence => ({
  words: texts.map((text) => ({ text })),
  translation: { vi: 'x' },
  ...(blank === undefined ? {} : { blank }),
})
type Order = Extract<LessonExercise, { type: 'sentence-order' }>
const order = (s: LessonSentence, extra: string[] = []) => buildSentenceOrder(s, extra, seededRandom(1), false) as Order

describe('buildSentenceOrder', () => {
  it('skips punctuation and adds at most 2 distractors that share no text with a real tile', () => {
    const ex = order(sentence(['我', '爱', '你', '。']), ['我', '他', '她', '们', '你'])
    expect(ex.tiles).not.toContain('。')
    expect(ex.tiles.filter((t) => t === '我')).toHaveLength(1)
    expect(ex.tiles.length).toBe(5)
    expect(new Set(ex.tiles).size).toBe(ex.tiles.length)
  })
  it('returns null for punctuation-only, a single tile, or more than 12 tiles', () => {
    expect(order(sentence(['。', '！']))).toBeNull()
    expect(order(sentence(['我', '。']))).toBeNull()
    expect(order(sentence(Array(13).fill('我')))).toBeNull()
  })
  it('is deterministic', () => {
    const s = sentence(['我', '爱', '你'])
    expect(order(s, ['他', '她']).tiles).toEqual(order(s, ['他', '她']).tiles)
  })
})

describe('isSentenceOrderCorrect', () => {
  it('accepts swapping two identical tiles and rejects wrong order or distractors', () => {
    const ex = order(sentence(['我', '和', '我']), ['他'])
    expect(isSentenceOrderCorrect(ex, ['我', '和', '我'])).toBe(true)
    expect(isSentenceOrderCorrect(ex, ['和', '我', '我'])).toBe(false)
    expect(isSentenceOrderCorrect(ex, ['我', '和', '他'])).toBe(false)
  })
  it('ignores punctuation in the sentence', () => {
    expect(isSentenceOrderCorrect(order(sentence(['我', '爱', '你', '。'])), ['我', '爱', '你'])).toBe(true)
  })
})

describe('buildFillBlank', () => {
  const s = sentence(['我', '爱', '你'], 1)
  it('has the answer once, three distinct distractors', () => {
    const ex = buildFillBlank(s, ['爱', '他', '他', '她', '们', '我'], seededRandom(2)) as Extract<LessonExercise, { type: 'fill-blank' }>
    expect(ex.answer).toBe('爱')
    expect(ex.options).toHaveLength(4)
    expect(ex.options.filter((o) => o === '爱')).toHaveLength(1)
    expect(new Set(ex.options).size).toBe(4)
    expect(isChoiceCorrect(ex, '爱')).toBe(true)
    expect(isChoiceCorrect(ex, '他')).toBe(false)
  })
  it('returns null without blank, with a bad blank, or too few distractors', () => {
    expect(buildFillBlank(sentence(['我', '爱']), ['a', '他', '她', '们'], seededRandom(2))).toBeNull()
    expect(buildFillBlank(sentence(['我'], 5), ['他', '她', '们', '它'], seededRandom(2))).toBeNull()
    expect(buildFillBlank(s, ['爱', '他', '他', '她'], seededRandom(2))).toBeNull()
  })
})

describe('isChoiceCorrect', () => {
  it('grades comprehension by index', () => {
    const ex: LessonExercise = { type: 'comprehension', question: { prompt: { vi: 'q' }, options: [{ vi: 'a' }, { vi: 'b' }], answer: 1 } }
    expect(isChoiceCorrect(ex, 1)).toBe(true)
    expect(isChoiceCorrect(ex, 0)).toBe(false)
  })
  it('grades listen-choice by study item id', () => {
    const item = { kind: 'word', entry: { id: 'a', hanzi: '爱' } } as unknown as StudyItem
    const other = { kind: 'word', entry: { id: 'b', hanzi: '他' } } as unknown as StudyItem
    const ex: LessonExercise = { type: 'listen-choice', item, options: [item, other] }
    expect(isChoiceCorrect(ex, item)).toBe(true)
    expect(isChoiceCorrect(ex, other)).toBe(false)
  })
})

describe('buildListenChoice', () => {
  it('returns null when there are not enough distractors', () => {
    const item = { kind: 'word', entry: { id: 'a', hanzi: '爱', pinyin: 'ai', meanings: 'love' } } as unknown as StudyItem
    expect(buildListenChoice(item, [item], seededRandom(1))).toBeNull()
  })
})
