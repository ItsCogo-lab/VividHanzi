import { useMeaningLanguage } from '../../settings/settingsContext.ts'
import { formatPinyin, getMeanings } from '../dictionary.ts'
import type { Character, Word } from '../types.ts'
import { PinyinText } from './PinyinText.tsx'
import { ToneHanzi } from './ToneHanzi.tsx'

type EntryLabelProps = {
  entry: Character | Word
  /** Adds the first meaning after the pinyin. */
  withMeaning?: boolean
  /** A meaning to show instead of the dictionary's first one (written for a set). */
  meaning?: string
}

/** Hanzi and pinyin (and optionally the meaning) on one line, for lists and tables. */
export function EntryLabel({ entry, withMeaning = false, meaning }: EntryLabelProps) {
  const language = useMeaningLanguage()
  // The {' '} separate the words when read aloud; gap provides the visual spacing
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-2">
      <ToneHanzi entry={entry} className="text-xl" />{' '}
      <PinyinText pinyin={formatPinyin(entry)} className="text-accent-strong" />
      {withMeaning && (
        <>
          {' '}
          <span className="text-ink-muted">{meaning ?? getMeanings(entry.meanings, language)[0]}</span>
        </>
      )}
    </span>
  )
}
