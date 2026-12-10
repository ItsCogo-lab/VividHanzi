import { describe, expect, it } from 'vitest'
import { cedictFixture } from '../fixtures/cedict.ts'
import { cleanMeaning, createCedictIndex, findEntries, readingOf, traditionalOf, usableMeanings, vietnameseMeanings, viOverrideProblems } from './cedict.ts'
import { parseCvdict } from './cvdict.ts'

const index = createCedictIndex(cedictFixture)

describe('CC-CEDICT adapter', () => {
  it('groups by simplified form and converts the pinyin to tone marks', () => {
    expect(index.get('柠檬')).toEqual([{ traditional: '檸檬', simplified: '柠檬', pinyin: 'níng méng', english: ['lemon'] }])
  })

  it('looks up by hanzi and pinyin without mixing in proper nouns', () => {
    const entries = findEntries(index, '柠檬', 'níng méng')
    expect(usableMeanings(entries)).toEqual(['lemon'])
    expect(traditionalOf(entries)).toBe('檸檬')
  })

  it('respects the preferred traditional form (里 → 裡)', () => {
    expect(findEntries(index, '里', 'lǐ').map((entry) => entry.traditional)).toEqual(['裡'])
  })

  it('ignores entries that are only notes when choosing the traditional form', () => {
    const entries = index.get('里')!.filter((entry) => entry.pinyin === 'lǐ')
    expect(entries.map((entry) => entry.traditional)).toEqual(['裏', '裡'])
    expect(traditionalOf(entries)).toBe('裡')
  })

  it('does not choose a traditional form if CC-CEDICT gives two (回 and 迴)', () => {
    expect(traditionalOf(findEntries(index, '回', 'huí'))).toBeUndefined()
  })

  it('keeps the notes if a reading only has notes (柠: "used in 柠檬")', () => {
    expect(usableMeanings(findEntries(index, '柠', 'níng'))).toEqual(['used in 柠檬'])
  })

  it('puts first the traditional form most used in words (只 zhī: 隻 before 秖)', () => {
    const zhi = createCedictIndex(
      JSON.stringify([
        { traditional: '只', simplified: '只', pinyin: 'zhi3', english: ['only; merely; just'] },
        { traditional: '秖', simplified: '只', pinyin: 'zhi1', english: ['grain that has begun to ripen'] },
        { traditional: '隻', simplified: '只', pinyin: 'zhi1', english: ['classifier for birds and certain animals'] },
        { traditional: '一隻', simplified: '一只', pinyin: 'yi1 zhi1', english: ['one (animal)'] },
      ]),
    )
    expect(usableMeanings(findEntries(zhi, '只', 'zhī'))).toEqual([
      'classifier for birds and certain animals',
      'grain that has begun to ripen',
    ])
    // Readings keep their order
    expect(zhi.get('只')!.map((entry) => entry.pinyin)).toEqual(['zhǐ', 'zhī', 'zhī'])
  })

  it('moves the main meaning first when CC-CEDICT starts with a usage note (老 lǎo)', () => {
    const lao = createCedictIndex(
      JSON.stringify([
        { traditional: '老', simplified: '老', pinyin: 'lao3', english: ['prefix used before the surname of a person', 'old (of people)', 'experienced'] },
      ]),
    )
    expect(usableMeanings(findEntries(lao, '老', 'lǎo'))).toEqual(['old (of people)', 'prefix used before the surname of a person', 'experienced'])
  })

  it('cleans up the internal notation', () => {
    expect(cleanMeaning('used in 檸檬|柠檬[ning2 meng2]')).toBe('used in 柠檬')
    expect(cleanMeaning('người hầu (cách phát âm tại Đài Loan [zong4])')).toBe('người hầu')
  })

  it('finds the reading of a character within a word', () => {
    expect(readingOf(index, '好', 'hǎo')).toBe('hǎo')
    expect(readingOf(index, '柠', 'níng')).toBe('níng')
    expect(readingOf(index, '柠', 'nìng')).toBeUndefined()
  })

  it("accepts CC-CEDICT's neutral tone where the HSK list has the tone (关系 guān xì)", () => {
    expect(usableMeanings(findEntries(index, '关系', 'guān xì'))).toEqual(['relation', 'relationship'])
    expect(findEntries(index, '关系', 'guǎn xì')).toEqual([])
  })

  it('uses the readings CC-CEDICT marks with "also pr." (钥 yào)', () => {
    expect(readingOf(index, '钥', 'yào')).toBe('yào')
    expect(usableMeanings(findEntries(index, '钥', 'yào'))).toEqual(['key'])
    expect(readingOf(index, '钥', 'yǎo')).toBeUndefined()
  })

  describe('Vietnamese meanings (CVDICT)', () => {
    const withVietnamese = (entries: object[], cvdict: string) => createCedictIndex(JSON.stringify(entries), parseCvdict(cvdict))

    it('takes the Vietnamese of the English glosses that are kept, in their order', () => {
      const vi = withVietnamese(
        [{ traditional: '蘋果', simplified: '苹果', pinyin: 'ping2 guo3', english: ['apple', 'CL:個|个[ge4]'] }],
        '蘋果 苹果 [ping2 guo3] /quả táo/LT:個|个[ge4]/',
      )
      const entries = findEntries(vi, '苹果', 'píng guǒ')
      expect(usableMeanings(entries)).toEqual(['apple'])
      expect(vietnameseMeanings(entries)).toEqual(['quả táo'])
    })

    it('follows the main meaning moved first (老 lǎo)', () => {
      const vi = withVietnamese(
        [{ traditional: '老', simplified: '老', pinyin: 'lao3', english: ['prefix used before the surname of a person', 'old (of people)'] }],
        '老 老 [lao3] /tiền tố dùng trước họ của một người/già (người)/',
      )
      expect(vietnameseMeanings(findEntries(vi, '老', 'lǎo'))).toEqual(['già (người)', 'tiền tố dùng trước họ của một người'])
    })

    it('drops glosses left in English and cleans the notation', () => {
      const vi = withVietnamese(
        [{ traditional: '綠', simplified: '绿', pinyin: 'lu:4', english: ['green', 'to cheat on (from 綠帽子|绿帽子[lu:4 mao4 zi5])'] }],
        '綠 绿 [lu:4] /màu xanh lá/to cheat on (from 綠帽子|绿帽子[lu:4 mao4 zi5])/',
      )
      expect(vietnameseMeanings(findEntries(vi, '绿', 'lǜ'))).toEqual(['màu xanh lá'])
    })

    it('uses CVDICT translations in order when it split or merged the glosses, never more than the English', () => {
      const vi = withVietnamese(
        [
          { traditional: '現在', simplified: '现在', pinyin: 'xian4 zai4', english: ['now; at present'] },
          { traditional: '媽媽', simplified: '妈妈', pinyin: 'ma1 ma5', english: ['mama', 'mommy', 'mother', 'CL:個|个[ge4]'] },
        ],
        '現在 现在 [xian4 zai4] /bây giờ/hiện tại/\n媽媽 妈妈 [ma1 ma5] /mẹ/má/LT:個|个[ge4]/',
      )
      expect(vietnameseMeanings(findEntries(vi, '现在', 'xiàn zài'))).toEqual(['bây giờ'])
      expect(vietnameseMeanings(findEntries(vi, '妈妈', 'mā ma'))).toEqual(['mẹ', 'má'])
    })

    it('pairs repeated lines in order', () => {
      const vi = withVietnamese(
        [
          { traditional: '重', simplified: '重', pinyin: 'chong2', english: ['to repeat'] },
          { traditional: '重', simplified: '重', pinyin: 'chong2', english: ['again'] },
        ],
        '重 重 [chong2] /lặp lại/\n重 重 [chong2] /lần nữa/',
      )
      expect(vietnameseMeanings(findEntries(vi, '重', 'chóng'))).toEqual(['lặp lại', 'lần nữa'])
    })

    it('without CVDICT there are no Vietnamese meanings', () => {
      expect(vietnameseMeanings(findEntries(index, '柠檬', 'níng méng'))).toEqual([])
    })
  })

  describe('reviewed Vietnamese (vi-overrides.json)', () => {
    const entries = [
      { traditional: '看', simplified: '看', pinyin: 'kan4', english: ['to see; to look at', 'to visit; to call on', 'to look after'] },
      { traditional: '顔', simplified: '颜', pinyin: 'yan2', english: ['Japanese variant of 顏|颜[yan2]'] },
    ]
    const cvdict = '看 看 [kan4] /xem thăm; thăm viếng/thăm/chăm sóc/\n顔 颜 [yan2] /biến thể Nhật Bản của 顏|颜[yan2]/'
    const overrides = {
      '看 看 kàn': { vi: ['nhìn; xem', 'thăm'], note: 'first gloss' },
      '顔 颜 yán': { vi: [], note: 'a note, not a meaning' },
    }
    const reviewed = createCedictIndex(JSON.stringify(entries), parseCvdict(cvdict), overrides)

    it('replaces CVDICT for that entry, as is', () => {
      expect(vietnameseMeanings(findEntries(reviewed, '看', 'kàn'))).toEqual(['nhìn; xem', 'thăm'])
    })

    it('an empty list removes the CVDICT glosses', () => {
      expect(vietnameseMeanings(findEntries(reviewed, '颜', 'yán'))).toEqual([])
    })

    it('reports a key that is no CC-CEDICT entry and a gloss that is not shown', () => {
      const shown = [vietnameseMeanings(findEntries(reviewed, '看', 'kàn'))]
      expect(viOverrideProblems(overrides, reviewed, shown)).toEqual([])
      expect(viOverrideProblems({ '看 看 kān': { vi: ['trông'], note: '' } }, reviewed, shown)).toEqual(['Vietnamese override "看 看 kān": no such CC-CEDICT entry'])
      expect(viOverrideProblems({ '看 看 kàn': { vi: ['nhìn; xem', 'đọc'], note: '' } }, reviewed, shown)).toEqual([
        'Vietnamese override "看 看 kàn": "đọc" is not shown in any entry',
      ])
    })
  })
})
