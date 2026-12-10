import { describe, expect, it } from 'vitest'
import { allCharacters, allWords } from './index.ts'
import { WORD_IMAGES, wordImageUrl } from './wordImages.ts'

// Only the file names are needed: the globs are lazy and nothing is loaded.
const publicFiles = Object.keys(import.meta.glob('/public/word-images/*.svg'))
const twemojiFiles = Object.keys(import.meta.glob('/node_modules/@twemoji/svg/*.svg'))

describe('word images', () => {
  const entries = Object.entries(WORD_IMAGES)
  const codes = new Set(entries.map(([, code]) => code))

  // Duplicate keys need no test: TypeScript rejects them in an object literal.
  it('maps some words', () => {
    expect(entries.length).toBeGreaterThan(100)
  })

  it('only maps HSK 1-4 words and characters', () => {
    const hanzi = new Set([...allWords, ...allCharacters].map((entry) => entry.hanzi))
    expect(entries.map(([key]) => key).filter((key) => !hanzi.has(key))).toEqual([])
  })

  it('has every picture in @twemoji/svg', () => {
    const twemoji = new Set(twemojiFiles.map((file) => file.slice('/node_modules/@twemoji/svg/'.length, -4)))
    expect([...codes].filter((code) => !twemoji.has(code))).toEqual([])
  })

  it('has exactly the mapped pictures in public/word-images', () => {
    expect(publicFiles.map((file) => file.slice('/public/word-images/'.length, -4)).sort()).toEqual([...codes].sort())
  })

  it('builds the URL from the base path', () => {
    expect(wordImageUrl('苹果')).toBe(`${import.meta.env.BASE_URL}word-images/1f34e.svg`)
    expect(wordImageUrl('东西')).toBeUndefined()
  })
})
