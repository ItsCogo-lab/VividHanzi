import { useId, useState } from 'react'
import { Button } from '../../../../src/components/ui/Button.tsx'
import type { ReadingContent } from '../../../../src/features/content/reading.ts'
import { useDictionaryStore } from '../../../../src/features/dictionary/dictionaryContext.ts'
import { text } from '../../text.ts'
import { draftReading } from './readingDraft.ts'

const inputClasses = 'w-full rounded-xl border border-line bg-surface px-3 py-2'

type Props = {
  /** Chinese title, kept by the editor so that it survives a reload of this panel. */
  title: string
  body: string
  onTitle: (title: string) => void
  onBody: (body: string) => void
  paragraphCount: number
  /** Gets the drafted title and paragraphs; the rest of the reading is the editor's to keep. */
  onDraft: (draft: Pick<ReadingContent, 'title' | 'paragraphs'>) => void
}

/** Pasted Chinese text → an automatic draft of the reading (words and pinyin), for the teacher to correct. */
export function ReadingTextInput({ title, body, onTitle, onBody, paragraphCount, onDraft }: Props) {
  const id = useId()
  const { wordIndex } = useDictionaryStore()
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [failed, setFailed] = useState(false)

  const make = async () => {
    setBusy(true)
    setFailed(false)
    try {
      // The pinyin engine is large: loaded only when a draft is made
      const [{ annotateSentence }, { getDatasetReadings }] = await Promise.all([
        import('../../../../src/features/customSets/pinyinEngine.ts'),
        import('../../../../src/features/customSets/sentenceProcessing.ts'),
      ])
      onDraft(draftReading({ title, body }, wordIndex, (chinese) => annotateSentence(chinese, getDatasetReadings)))
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-title`} className="font-medium">
          {text.reading.titleZh}
        </label>
        <input id={`${id}-title`} value={title} onChange={(event) => onTitle(event.target.value)} className={inputClasses} />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-body`} className="font-medium">
          {text.reading.bodyZh}
        </label>
        <textarea
          id={`${id}-body`}
          value={body}
          onChange={(event) => onBody(event.target.value)}
          aria-describedby={`${id}-hint`}
          rows={8}
          className={inputClasses}
        />
        <p id={`${id}-hint`} className="text-sm text-ink-muted">
          {text.reading.bodyHint}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {confirming ? (
          <>
            <p className="font-medium">{text.reading.replaceAsk(paragraphCount)}</p>
            <Button
              variant="primary"
              disabled={busy}
              onClick={() => {
                setConfirming(false)
                void make()
              }}
            >
              {text.reading.replace}
            </Button>
            <Button onClick={() => setConfirming(false)}>{text.reading.cancel}</Button>
          </>
        ) : (
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() => (paragraphCount > 0 ? setConfirming(true) : void make())}
          >
            {text.reading.makeDraft}
          </Button>
        )}
        {busy && (
          <p role="status" className="text-ink-muted">
            {text.reading.makingDraft}
          </p>
        )}
        {failed && (
          <p role="alert" className="text-danger">
            {text.reading.draftError}
          </p>
        )}
      </div>
    </section>
  )
}
