/**
 * CVDICT adapter (CC BY-SA 4.0, Phong Phan), file `CVDICT.u8`.
 *
 * CVDICT translates CC-CEDICT into Vietnamese line by line, keeping the
 * hanzi and pinyin, in CC-CEDICT's format:
 * `繁體 简体 [pin1 yin1] /nghĩa 1/nghĩa 2/`.
 *
 * Responsibility: Vietnamese glosses for a CC-CEDICT entry. Which glosses
 * are used is decided by cedict.ts, with the English ones.
 */
import { numberedPinyinToToneMarks } from '../../../src/lib/pinyin.ts'

/** Glosses by "traditional simplified pinyin" (tone marks). A key can repeat, like in CC-CEDICT. */
export type CvdictIndex = ReadonlyMap<string, readonly (readonly string[])[]>

const LINE = /^(\S+) (\S+) \[([^\]]+)\] \/(.*)\/\s*$/

export function parseCvdict(text: string): CvdictIndex {
  const index = new Map<string, string[][]>()
  for (const line of text.split('\n')) {
    if (line.startsWith('#')) continue
    const match = LINE.exec(line)
    if (!match) continue
    const [, traditional, simplified, pinyin, glosses] = match
    const key = cvdictKey(traditional!, simplified!, numberedPinyinToToneMarks(pinyin!))
    index.set(key, [...(index.get(key) ?? []), glosses!.split('/')])
  }
  return index
}

function cvdictKey(traditional: string, simplified: string, pinyin: string): string {
  return `${traditional} ${simplified} ${pinyin}`
}

/** CVDICT lines for an entry, in file order. Pinyin in tone marks, as in the CC-CEDICT index. */
export function cvdictGlosses(index: CvdictIndex, traditional: string, simplified: string, pinyin: string): readonly (readonly string[])[] {
  return index.get(cvdictKey(traditional, simplified, pinyin)) ?? []
}

const VIETNAMESE_LETTER = /[àáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ]/i

/**
 * A gloss the translation left in English: no Vietnamese letter, and two
 * lowercase words in a row that are both in the English gloss (capitalized
 * words are proper nouns, which CVDICT keeps). Vietnamese written without
 * diacritics ("con trai" for "son") is kept. Pinyin in brackets doesn't count.
 */
export function isEnglishLeftover(gloss: string, english: string): boolean {
  if (VIETNAMESE_LETTER.test(gloss)) return false
  const englishWords = new Set(english.toLowerCase().match(/[a-z]+/g))
  const words = gloss.replace(/\[[^\]]*\]/g, ' ').split(/[^\p{L}]+/u)
  return words.some((word, position) => {
    const next = words[position + 1]
    return next !== undefined && /^[a-z]+$/.test(word) && /^[a-z]+$/.test(next) && englishWords.has(word) && englishWords.has(next)
  })
}

/** CVDICT's dictionary notes, like CC-CEDICT's in cedict.ts ("biến thể của", "LT:", "Lý (họ)"). */
const NOTES = [
  /^(\S+ )?(cũ |cổ )?biến thể (cũ |cổ )?của /i,
  /^xem /i,
  /^dùng trong /i,
  /^viết tắt (của|cho) /i,
  /^cũng (viết|phát âm)/i,
  /^LT ?:/,
  /^lượng từ:/i,
  /phát âm \[/i,
  /\(họ\)/i,
  /^họ \p{Lu}/u,
  /^bộ thủ /i,
]

/** Whether a gloss translates the word rather than being a dictionary note. */
export function isVietnameseTranslation(gloss: string): boolean {
  return !NOTES.some((pattern) => pattern.test(gloss))
}

/** CVDICT's rendering of CC-CEDICT's "(bound form)": a grammar label, not part of the meaning. */
export function withoutBoundFormLabel(gloss: string): string {
  return gloss.replace(/\s*\((hình thức|dạng) kết hợp\)\s*/g, ' ').trim()
}
