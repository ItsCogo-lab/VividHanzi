import { useId, useState } from 'react'
import { Button } from '../../../../src/components/ui/Button.tsx'
import type { ReadingContentSentence, ReadingContentWord } from '../../../../src/features/content/reading.ts'
import { useDictionaryStore } from '../../../../src/features/dictionary/dictionaryContext.ts'
import { text } from '../../text.ts'
import { draftSentence, type Annotate } from './readingDraft.ts'
import { SentenceEditor } from './SentenceEditor.tsx'

type Props = {
  questions: ReadingContentSentence[]
  onChange: (questions: ReadingContentSentence[]) => void
  annotate: Annotate | null
  onAddToVocabulary: (word: ReadingContentWord) => void
  isInVocabulary: (word: ReadingContentWord) => boolean
}

/** Comprehension questions: one per line of the box, then each is edited like a sentence. */
export function ReadingQuestions({ questions, onChange, annotate, onAddToVocabulary, isInVocabulary }: Props) {
  const id = useId()
  const { wordIndex } = useDictionaryStore()
  const [lines, setLines] = useState('')
  const [confirming, setConfirming] = useState(false)

  const make = () => {
    if (!annotate) return
    const drafted = lines
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line !== '')
      .map((line) => draftSentence(line, wordIndex, annotate))
    onChange(drafted)
    setConfirming(false)
  }
  const hasLines = lines.trim() !== ''

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">{text.reading.questions.heading}</h2>
      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-lines`} className="font-medium">
          {text.reading.questions.lines}
        </label>
        <textarea
          id={`${id}-lines`}
          value={lines}
          onChange={(event) => setLines(event.target.value)}
          rows={3}
          className="w-full rounded-xl border border-line bg-surface px-3 py-2"
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {confirming ? (
          <>
            <p className="font-medium">{text.reading.questions.replaceAsk(questions.length)}</p>
            <Button variant="danger" onClick={make}>
              {text.reading.replace}
            </Button>
            <Button variant="secondary" onClick={() => setConfirming(false)}>{text.reading.cancel}</Button>
          </>
        ) : (
          <Button
            variant="secondary"
            disabled={!annotate || !hasLines}
            onClick={() => (questions.length > 0 ? setConfirming(true) : make())}
          >
            {text.reading.questions.make}
          </Button>
        )}
      </div>
      {questions.map((question, q) => (
        <SentenceEditor
          key={q}
          label={text.reading.sentence.question(q + 1)}
          sentence={question}
          onChange={(next) => onChange(questions.map((x, i) => (i === q ? next : x)))}
          annotate={annotate}
          onAddToVocabulary={onAddToVocabulary}
          isInVocabulary={isInVocabulary}
        />
      ))}
    </section>
  )
}
