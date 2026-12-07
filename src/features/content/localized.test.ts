import { describe, expect, it } from 'vitest'
import { isValidSlug, parseLocalizedText, pickLocalized } from './localized.ts'

describe('pickLocalized', () => {
  it('returns the requested language', () => {
    expect(pickLocalized({ vi: 'Ăn uống', en: 'Food' }, 'vi')).toBe('Ăn uống')
  })
  it('falls back when the requested one is blank', () => {
    expect(pickLocalized({ vi: '  ', en: 'Food' }, 'vi')).toBe('Food')
    expect(pickLocalized({ vi: 'Ăn uống' }, 'en')).toBe('Ăn uống')
  })
  it('returns an empty string for nothing', () => {
    expect(pickLocalized(undefined, 'vi')).toBe('')
    expect(pickLocalized({ vi: ' ', en: ' ' }, 'en')).toBe('')
  })
})

describe('parseLocalizedText', () => {
  it('accepts vi with or without en', () => {
    expect(parseLocalizedText({ vi: '' })).toEqual({ vi: '' })
    expect(parseLocalizedText({ vi: 'a', en: 'b' })).toEqual({ vi: 'a', en: 'b' })
  })
  it('rejects bad shapes', () => {
    expect(parseLocalizedText({ vi: 1 })).toBeNull()
    expect(parseLocalizedText({ vi: 'a', en: 2 })).toBeNull()
    expect(parseLocalizedText('x')).toBeNull()
  })
})

describe('isValidSlug', () => {
  it('checks the format', () => {
    expect(isValidSlug('food-drink')).toBe(true)
    expect(isValidSlug('Food')).toBe(false)
    expect(isValidSlug('a--b')).toBe(false)
    expect(isValidSlug('')).toBe(false)
  })
})
