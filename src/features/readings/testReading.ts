import { fromLegacyReading, type ReadingContent } from '../content/reading.ts'
import { parseReadings } from './reading.ts'

/** A short reading written for the tests. */
export const TEST_READING_JSON = JSON.stringify({
  book: 'Test Book',
  level: 4,
  unit: '2',
  position: 1,
  title: { words: [['我', 'wǒ', 'I'], ['喜欢', 'xǐ huan', 'to like'], ['“'], ['快', 'kuài', 'fast'], ['”']], translation: 'I like "fast"' },
  paragraphs: [
    [
      {
        words: [['我', 'wǒ', 'I'], ['很', 'hěn', 'very'], ['忙', 'máng', 'busy'], ['。']],
        translation: 'I am very busy.',
      },
      {
        words: [['快点儿', 'kuài diǎn r', 'hurry up'], ['！']],
        translation: 'Hurry up!',
      },
    ],
    {
      speaker: { words: [['老师', 'lǎo shī', 'teacher']], translation: 'Teacher' },
      sentences: [{ words: [['价格', 'jià gé', 'price'], ['怎么样', 'zěn me yàng', 'how'], ['？']], translation: 'How is the price?' }],
    },
  ],
  vocabulary: [['价格', 'jià gé', 'n. price']],
  questions: [{ words: [['你', 'nǐ', 'you'], ['忙', 'máng', 'busy'], ['吗', 'ma', '(question particle)'], ['？']], translation: 'Are you busy?' }],
})

/**
 * The same reading as published content: every Vietnamese text is its
 * English one plus " (vi)", so tests can tell which language is shown.
 */
export const TEST_READING_CONTENT: ReadingContent = JSON.parse(
  JSON.stringify(fromLegacyReading(parseReadings(TEST_READING_JSON)[0]!)),
  (_key, value: unknown) => {
    if (typeof value === 'object' && value !== null && 'vi' in value && value.vi === '' && 'en' in value) {
      return { vi: `${String(value.en)} (vi)`, en: value.en }
    }
    return value
  },
) as ReadingContent
