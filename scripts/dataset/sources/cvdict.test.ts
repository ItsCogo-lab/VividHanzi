import { describe, expect, it } from 'vitest'
import { cvdictGlosses, isEnglishLeftover, isVietnameseTranslation, parseCvdict, withoutBoundFormLabel } from './cvdict.ts'

const cvdict = parseCvdict(`# CVDICT - Chinese-Vietnamese dictionary
#! license=https://creativecommons.org/licenses/by-sa/4.0/
蘋果 苹果 [ping2 guo3] /quả táo/LT:個|个[ge4]/
綠 绿 [lu:4] /màu xanh lá/cắm sừng/
里 里 [Li3] /Lý (họ)/
澳洲廣播電臺 澳洲广播电台 [[Ao4 zhou1]] /malformed/
重 重 [chong2] /lặp lại/
重 重 [chong2] /lần thứ hai/
`)

describe('parseCvdict', () => {
  it('indexes by traditional, simplified and tone-marked pinyin (u: → ü), skipping comments', () => {
    expect(cvdictGlosses(cvdict, '蘋果', '苹果', 'píng guǒ')).toEqual([['quả táo', 'LT:個|个[ge4]']])
    expect(cvdictGlosses(cvdict, '綠', '绿', 'lǜ')).toEqual([['màu xanh lá', 'cắm sừng']])
    expect(cvdict.size).toBe(4)
  })

  it('keeps capitals: they mark proper nouns', () => {
    expect(cvdictGlosses(cvdict, '里', '里', 'Lǐ')).toEqual([['Lý (họ)']])
    expect(cvdictGlosses(cvdict, '里', '里', 'lǐ')).toEqual([])
  })

  it('keeps repeated lines in order', () => {
    expect(cvdictGlosses(cvdict, '重', '重', 'chóng')).toEqual([['lặp lại'], ['lần thứ hai']])
  })
})

describe('isEnglishLeftover', () => {
  it('flags glosses left in English: two lowercase words in a row taken from the English gloss', () => {
    expect(isEnglishLeftover('to cheat on', 'to cheat on')).toBe(true)
    expect(isEnglishLeftover('classifier for birds 鳥|鸟[niao3]', 'classifier for birds 鳥|鸟[niao3]')).toBe(true)
    expect(isEnglishLeftover('chip silicon', 'silicon chip')).toBe(true)
    expect(isEnglishLeftover('to eat; to consume', 'to eat; to consume')).toBe(true)
  })

  it('keeps Vietnamese even without diacritics, proper nouns and single words', () => {
    expect(isEnglishLeftover('màu xanh lá', 'green')).toBe(false)
    expect(isEnglishLeftover('con trai', 'son')).toBe(false)
    expect(isEnglishLeftover('Hong Kong', 'Hong Kong')).toBe(false)
    expect(isEnglishLeftover('OK!', 'OK!')).toBe(false)
    expect(isEnglishLeftover('taxi', 'taxi')).toBe(false)
    expect(isEnglishLeftover('lượng từ cho chim', 'classifier for birds')).toBe(false)
  })
})

describe('isVietnameseTranslation', () => {
  it('tells translations from dictionary notes', () => {
    expect(isVietnameseTranslation('bây giờ')).toBe(true)
    expect(isVietnameseTranslation('họ hàng')).toBe(true)
    expect(isVietnameseTranslation('lượng từ chỉ tần suất của một hành động')).toBe(true)
    for (const note of ['LT:個|个[ge4]', 'lượng từ: 件[jian4]', 'biến thể của 吃[chi1]', 'biến thể cổ của 五[wu3]', 'xem 基友[ji1 you3]', 'dùng trong 柠檬', 'viết tắt của 北京', 'Lý (họ)', 'họ Đinh', 'Đài Loan phát âm [xing4]']) {
      expect(isVietnameseTranslation(note)).toBe(false)
    }
  })
})

describe('withoutBoundFormLabel', () => {
  it('drops the bound-form label and keeps the meaning', () => {
    expect(withoutBoundFormLabel('(hình thức kết hợp) không; bất-')).toBe('không; bất-')
    expect(withoutBoundFormLabel('quý (dạng kết hợp) giá')).toBe('quý giá')
    expect(withoutBoundFormLabel('(dạng kết hợp)')).toBe('')
    expect(withoutBoundFormLabel('bây giờ')).toBe('bây giờ')
  })
})
