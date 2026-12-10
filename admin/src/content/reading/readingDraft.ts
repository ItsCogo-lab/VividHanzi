import { splitSyllables } from '../../../../src/lib/tones.ts'
import type { ReadingContent, ReadingContentSentence, ReadingContentWord } from '../../../../src/features/content/reading.ts'
import type { SentenceToken } from '../../../../src/features/customSets/types.ts'
import { segmentSentence, type WordIndex } from '../../../../src/features/dictionary/segmentation.ts'

/** The pinyin engine: in the app, `(c) => annotateSentence(c, getDatasetReadings)`. */
export type Annotate = (chinese: string) => SentenceToken[]

const HAN = /\p{Script=Han}/u
const SPEAKER_LINE = /^([^\s：:。！？]{1,10})[：:]\s*(.+)$/u
const SENTENCE_END = /[。！？!?；…]+[”’」』）)]*/gu

function splitSentences(text: string): string[] {
  const sentences: string[] = []
  let start = 0
  for (const match of text.matchAll(SENTENCE_END)) {
    const end = match.index + match[0].length
    sentences.push(text.slice(start, end))
    start = end
  }
  sentences.push(text.slice(start))
  return sentences.map((sentence) => sentence.trim()).filter((sentence) => sentence !== '')
}

/** Pasted text → paragraphs (one per non-empty line), each with an optional speaker and its sentences. */
export function splitText(text: string): { speaker?: string; sentences: string[] }[] {
  const paragraphs: { speaker?: string; sentences: string[] }[] = []
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (line === '') continue
    const speaker = SPEAKER_LINE.exec(line)
    const sentences = splitSentences(speaker ? speaker[2]! : line)
    if (speaker) paragraphs.push({ speaker: speaker[1]!, sentences })
    else if (sentences.length > 0) paragraphs.push({ sentences })
  }
  return paragraphs
}

/** One reading per character (code point) of the sentence; undefined where unknown or uncertain. */
function characterReadings(chinese: string, annotate: Annotate): (string | undefined)[] {
  return annotate(chinese).flatMap((token) => {
    const length = Array.from(token.text).length
    const reading = HAN.test(token.text) && !token.uncertain ? token.pinyin : undefined
    return Array.from({ length }, () => reading)
  })
}

/** The engine's reading of every character, uncertain ones included. */
function characterGuesses(chinese: string, annotate: Annotate): (string | undefined)[] {
  return annotate(chinese).flatMap((token) => {
    const length = Array.from(token.text).length
    return Array.from({ length }, () => (HAN.test(token.text) ? token.pinyin : undefined))
  })
}

/**
 * Fills an uncertain reading when the dictionary agrees with the engine's guess:
 * every entry written with these hanzi has the one reading, and it is the guess
 * (王 wáng, 你们 nǐ men). Where entries disagree (长 cháng / zhǎng) it stays empty.
 */
function confirmByDictionary(text: string, readings: (string | undefined)[], guesses: readonly (string | undefined)[], index: WordIndex) {
  // A word has one reading; a character lists all of its readings (王: wáng, wàng), each one counts
  const spellings = new Set(
    index.find(text).flatMap((item) => (item.kind === 'word' ? [item.entry.pinyin] : item.entry.pinyin)).map((pinyin) => splitSyllables(pinyin).join(' ').toLowerCase()),
  )
  if (spellings.size !== 1) return
  const syllables = [...spellings][0]!.split(' ')
  if (syllables.length !== readings.length) return
  readings.forEach((reading, i) => {
    if (reading === undefined && guesses[i] !== undefined && guesses[i]!.toLowerCase() === syllables[i]) readings[i] = guesses[i]
  })
}

function joinReadings(readings: readonly (string | undefined)[]): string | undefined {
  return readings.length > 0 && readings.every((reading) => reading) ? readings.join(' ') : undefined
}

function makeWord(text: string, pinyin: string | undefined): ReadingContentWord {
  return pinyin === undefined ? { text } : { text, pinyin }
}

export function draftSentence(chinese: string, index: WordIndex, annotate: Annotate): ReadingContentSentence {
  const readings = characterReadings(chinese, annotate)
  const guesses = characterGuesses(chinese, annotate)
  const words: ReadingContentWord[] = []
  const symbols = Array.from(chinese)
  let position = 0
  for (const piece of segmentSentence(chinese, index, readings)) {
    const characters = Array.from(piece.text)
    const pieceReadings = readings.slice(position, position + characters.length)
    // A lone 儿 right after a hanzi could be erhua ("r") or a real syllable ("ér"):
    // not guessed, the teacher chooses (see pinyinChoices)
    if (piece.text === '儿' && position > 0 && HAN.test(symbols[position - 1]!) && pieceReadings[0] === 'ér') {
      pieceReadings[0] = undefined
    }
    const isLoneEr = piece.text === '儿' && position > 0 && HAN.test(symbols[position - 1]!)
    if (piece.item && !isLoneEr) confirmByDictionary(piece.text, pieceReadings, guesses.slice(position, position + characters.length), index)
    position += characters.length
    if (piece.item) {
      // Erhua: the dictionary writes 儿 as the syllable "r" (哪儿 nǎr)
      const syllables = piece.item.kind === 'word' ? splitSyllables(piece.item.entry.pinyin) : []
      if (
        characters.length > 1 &&
        characters.at(-1) === '儿' &&
        syllables.length === characters.length &&
        syllables.at(-1)?.toLowerCase() === 'r' &&
        pieceReadings.at(-1) !== undefined
      ) {
        pieceReadings[pieceReadings.length - 1] = 'r'
      }
      words.push(makeWord(piece.text, joinReadings(pieceReadings)))
      continue
    }
    // Not in the dictionary: each hanzi on its own, the rest as it is
    let rest = ''
    characters.forEach((character, offset) => {
      if (HAN.test(character)) {
        if (rest) words.push({ text: rest })
        rest = ''
        words.push(makeWord(character, pieceReadings[offset]))
      } else rest += character
    })
    if (rest) words.push({ text: rest })
  }
  return { words, translation: { vi: '' } }
}

export function draftReading(
  input: { title: string; body: string },
  index: WordIndex,
  annotate: Annotate,
): Pick<ReadingContent, 'title' | 'paragraphs'> {
  return {
    title: draftSentence(input.title.trim(), index, annotate),
    paragraphs: splitText(input.body).map((paragraph) => ({
      ...(paragraph.speaker !== undefined && { speaker: draftSentence(paragraph.speaker, index, annotate) }),
      sentences: paragraph.sentences.map((sentence) => draftSentence(sentence, index, annotate)),
    })),
  }
}

/** The full readings of `text` when exactly one character is uncertain: one per candidate. */
export function pinyinChoices(text: string, annotate: Annotate): string[] {
  if (text === '儿') return ['r', 'ér']
  const tokens = annotate(text)
  const han = tokens.filter((token) => HAN.test(token.text))
  const uncertain = han.filter((token) => token.uncertain)
  if (uncertain.length !== 1) return []
  const candidates = uncertain[0]!.candidates ?? []
  if (han.some((token) => !token.uncertain && !token.pinyin)) return []
  return candidates.map((candidate) =>
    han.map((token) => (token.uncertain ? candidate : token.pinyin)).join(' '),
  )
}
