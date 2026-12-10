import { useId } from 'react'
import { Button } from '../../../../src/components/ui/Button.tsx'
import type { ReadingContentWord } from '../../../../src/features/content/reading.ts'
import { text } from '../../text.ts'
import { meaningWith, setWord } from './readingEdits.ts'

const inputClasses = 'w-full rounded-xl border border-line bg-surface px-3 py-2'

type Props = {
  vocabulary: ReadingContentWord[]
  onChange: (vocabulary: ReadingContentWord[]) => void
}

/** The reading's list of new words. */
export function ReadingVocabulary({ vocabulary, onChange }: Props) {
  const id = useId()
  const patch = (index: number, change: Partial<ReadingContentWord>) => {
    const word = vocabulary[index]
    if (!word) return
    // `setWord` works on a sentence: a word list is a sentence with no translation of its own
    const { words } = setWord({ words: vocabulary, translation: { vi: '' } }, index, change)
    onChange(words)
  }
  const setMeaning = (index: number, language: 'vi' | 'en', value: string) => {
    const current = vocabulary[index]
    if (current) patch(index, { meaning: meaningWith(current, language, value) })
  }
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-lg font-semibold">{text.reading.vocabulary.heading}</h2>
      {vocabulary.length === 0 && <p className="text-ink-muted">{text.reading.vocabulary.none}</p>}
      {vocabulary.map((word, index) => (
        <div key={index} className="grid items-end gap-2 sm:grid-cols-[4rem_1fr_1fr_1fr_auto]">
          <p className="pb-2 text-xl">{word.text}</p>
          <div className="flex flex-col gap-1">
            <label htmlFor={`${id}-${index}-pinyin`} className="text-sm font-medium">
              {text.reading.sentence.pinyin}
            </label>
            <input
              id={`${id}-${index}-pinyin`}
              value={word.pinyin ?? ''}
              onChange={(event) => patch(index, { pinyin: event.target.value })}
              className={inputClasses}
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor={`${id}-${index}-vi`} className="text-sm font-medium">
              {text.reading.sentence.meaningVi}
            </label>
            <input
              id={`${id}-${index}-vi`}
              value={word.meaning?.vi ?? ''}
              onChange={(event) => setMeaning(index, 'vi', event.target.value)}
              className={inputClasses}
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor={`${id}-${index}-en`} className="text-sm font-medium">
              {text.reading.sentence.meaningEn}
            </label>
            <input
              id={`${id}-${index}-en`}
              value={word.meaning?.en ?? ''}
              onChange={(event) => setMeaning(index, 'en', event.target.value)}
              className={inputClasses}
            />
          </div>
          <Button variant="danger-quiet" onClick={() => onChange(vocabulary.filter((_, i) => i !== index))}>
            {text.reading.vocabulary.remove}
          </Button>
        </div>
      ))}
    </section>
  )
}
