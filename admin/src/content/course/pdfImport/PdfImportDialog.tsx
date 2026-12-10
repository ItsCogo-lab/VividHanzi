import { useEffect, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { Button } from '../../../../../src/components/ui/Button.tsx'
import { buttonClasses } from '../../../../../src/components/ui/buttonStyles.ts'
import { Dialog } from '../../../components/Dialog.tsx'
import { AiFillError, callCourseOutline } from '../../../ai/aiApi.ts'
import { text } from '../../../text.ts'
import { buildDigest, cleanPages, textlessShare, type PdfBook } from './pdfPages.ts'
import { readPdf } from './readPdf.ts'
import {
  addLesson, mergeWithPrevious, removeLesson, renameChapter, renameLesson, selectedLessons, setRange, toDraft, toggleLesson,
  type DraftOutline,
} from './outlineEdits.ts'

// The focused control unmounts on a step change; park focus on the dialog frame so its Escape/Tab handling keeps working
const keepFocusInDialog = (el: HTMLElement) => el.closest<HTMLElement>('[role=dialog]')?.focus()

const inputClasses = 'rounded-xl border border-line bg-surface px-3 py-2'

type State =
  | { step: 'choose'; error?: string }
  | { step: 'reading' }
  | { step: 'outlining'; book: PdfBook; warning?: string }
  | { step: 'failed'; book: PdfBook; warning?: string; message: string }
  | { step: 'outline'; book: PdfBook; warning?: string; draft: DraftOutline }

type Props = { client: SupabaseClient; open: boolean; onClose: () => void; onBuild?: (book: PdfBook, outline: DraftOutline) => void }

export function PdfImportDialog({ client, open, onClose, onBuild }: Props) {
  const [state, setState] = useState<State>({ step: 'choose' })
  const [file, setFile] = useState<File | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [book, setBook] = useState<PdfBook | null>(null)
  const [dragging, setDragging] = useState(false)

  const pick = (chosen: File | undefined, from: HTMLElement) => {
    if (!chosen) return
    // A drop is not filtered by the input's accept attribute
    if (chosen.type !== 'application/pdf' && !chosen.name.toLowerCase().endsWith('.pdf')) {
      setState({ step: 'choose', error: text.pdfImport.notPdf })
      return
    }
    keepFocusInDialog(from)
    setBook(null)
    setState({ step: 'reading' })
    setFile(chosen)
  }

  // Closing (open=false) cancels any read or AI call still running: results are dropped
  useEffect(() => {
    if (!open || !file) return
    let cancelled = false
    readPdf(file).then(
      (read) => {
        if (cancelled) return
        if (read.pages.length > 2000) return setState({ step: 'choose', error: text.pdfImport.tooLong })
        const share = textlessShare(cleanPages(read.pages))
        if (share >= 0.9) return setState({ step: 'choose', error: text.pdfImport.noText })
        setBook(read)
        setState({ step: 'outlining', book: read, warning: share >= 0.2 ? text.pdfImport.someTextless(Math.round(share * read.pages.length)) : undefined })
      },
      () => !cancelled && setState({ step: 'choose', error: text.pdfImport.unreadable }),
    )
    return () => {
      cancelled = true
    }
  }, [open, file])

  useEffect(() => {
    if (!open || !book) return
    let cancelled = false
    const cleaned = cleanPages(book.pages)
    const share = textlessShare(cleaned)
    const warning = share >= 0.2 ? text.pdfImport.someTextless(Math.round(share * book.pages.length)) : undefined
    callCourseOutline(client, buildDigest(book, cleaned), book.pages.length).then(
      (outline) => !cancelled && setState({ step: 'outline', book, warning, draft: toDraft(outline, book.pages.length) }),
      (error) => {
        if (cancelled) return
        const code = error instanceof AiFillError ? error.code : 'other'
        const errors = text.ai.errors as Record<string, string>
        setState({ step: 'failed', book, warning, message: errors[code] ?? errors.other! })
      },
    )
    return () => {
      cancelled = true
    }
  }, [open, book, attempt, client])

  const edit = (change: (d: DraftOutline) => DraftOutline) =>
    setState((s) => (s.step === 'outline' ? { ...s, draft: change(s.draft) } : s))

  const title = state.step === 'outline' ? text.pdfImport.title(state.book.fileName, state.book.pages.length) : text.pdfImport.titleEmpty
  const picking = state.step === 'choose'

  return (
    <Dialog title={title} open={open} onClose={onClose} wide={state.step === 'outline'}>
      <div className="flex max-h-[70vh] flex-col gap-3 overflow-y-auto pr-1">
        {picking && (
          <>
            <label
              className={`flex cursor-pointer flex-col items-center gap-3 rounded-xl border-2 border-dashed px-6 py-8 text-center has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent ${
                dragging ? 'border-accent bg-accent-soft' : 'border-line bg-paper hover:border-accent'
              }`}
              onDragOver={(event) => {
                event.preventDefault()
                setDragging(true)
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(event) => {
                event.preventDefault()
                setDragging(false)
                pick(event.dataTransfer.files[0], event.currentTarget)
              }}
            >
              <span className="font-medium">{text.pdfImport.dropHere}</span>
              <span className={buttonClasses('secondary')}>{text.pdfImport.chooseFile}</span>
              <span className="text-sm text-ink-muted">{text.pdfImport.fileHint}</span>
              <input
                type="file"
                accept="application/pdf"
                aria-label={text.pdfImport.chooseFile}
                className="sr-only"
                onChange={(event) => pick(event.target.files?.[0], event.currentTarget)}
              />
            </label>
            {state.error && <p role="alert" className="text-danger">{state.error}</p>}
          </>
        )}
        {state.step === 'reading' && <p role="status">{text.pdfImport.reading}</p>}
        {'warning' in state && state.warning && <p role="status" className="text-ink-muted">{state.warning}</p>}
        {state.step === 'outlining' && <p role="status">{text.pdfImport.outlining}</p>}
        {state.step === 'failed' && (
          <div className="flex flex-wrap items-center gap-3">
            <p role="alert" className="text-danger">{state.message}</p>
            <Button variant="secondary" onClick={(event) => {
                keepFocusInDialog(event.currentTarget)
                setState({ step: 'outlining', book: state.book, warning: state.warning })
                setAttempt((n) => n + 1)
              }}>{text.pdfImport.retry}</Button>
          </div>
        )}
        {state.step === 'outline' && <OutlineEditor draft={state.draft} edit={edit} />}
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
        {state.step === 'outline' && (
          <>
            <p className="mr-auto">{text.pdfImport.selectedCount(selectedLessons(state.draft).length)}</p>
            {onBuild && (
              <Button
                variant="primary"
                disabled={selectedLessons(state.draft).length === 0}
                onClick={() => onBuild(state.book, state.draft)}
              >
                {text.pdfImport.build(selectedLessons(state.draft).length)}
              </Button>
            )}
          </>
        )}
        <Button variant="secondary" onClick={onClose}>{text.pdfImport.close}</Button>
      </div>
    </Dialog>
  )
}

function OutlineEditor({ draft, edit }: { draft: DraftOutline; edit: (change: (d: DraftOutline) => DraftOutline) => void }) {
  return (
    <>
      {draft.chapters.map((chapter, ci) => (
        <section key={chapter.key} className="flex flex-col gap-2 rounded-xl border border-line p-3">
          <div className="flex items-center gap-3">
            <span aria-hidden="true" className="shrink-0 text-sm font-medium text-ink-muted">
              {text.pdfImport.chapterLabel(ci + 1)}
            </span>
            <input
              aria-label={text.pdfImport.chapterName(ci + 1)}
              value={chapter.title}
              onChange={(event) => edit((d) => renameChapter(d, chapter.key, event.target.value))}
              className={`${inputClasses} w-full font-semibold`}
            />
          </div>
          {chapter.lessons.length > 0 && (
            <div aria-hidden="true" className="grid grid-cols-[1.25rem_minmax(0,1fr)_auto_11rem] gap-x-3 px-1 text-sm text-ink-muted">
              <span />
              <span>{text.pdfImport.lessonName}</span>
              <span className="w-[9.5rem]">{text.pdfImport.pages}</span>
              <span />
            </div>
          )}
          {chapter.lessons.map((lesson, li) => {
            const name = lesson.title || text.pdfImport.lessonFallback(li + 1)
            return (
              <div
                key={lesson.key}
                className={`grid grid-cols-[1.25rem_minmax(0,1fr)_auto_11rem] items-center gap-x-3 rounded-lg px-1 py-1 ${lesson.selected ? '' : 'opacity-60'}`}
              >
                <input type="checkbox" aria-label={name} checked={lesson.selected} onChange={() => edit((d) => toggleLesson(d, lesson.key))} className="size-4" />
                <input
                  aria-label={`${text.pdfImport.lessonName}, ${name}`}
                  value={lesson.title}
                  onChange={(event) => edit((d) => renameLesson(d, lesson.key, event.target.value))}
                  className={`${inputClasses} w-full`}
                />
                <div className="flex items-center gap-1.5">
                  <PageInput
                    label={text.pdfImport.fromPage(name)}
                    value={lesson.from}
                    onCommit={(n) => edit((d) => setRange(d, lesson.key, n, lesson.to))}
                  />
                  <span aria-hidden="true">–</span>
                  <PageInput
                    label={text.pdfImport.toPage(name)}
                    value={lesson.to}
                    onCommit={(n) => edit((d) => setRange(d, lesson.key, lesson.from, n))}
                  />
                </div>
                <div className="flex justify-end gap-1">
                  {li > 0 && (
                    <Button
                      variant="secondary"
                      aria-label={`${text.pdfImport.merge}, ${name}`}
                      title={text.pdfImport.merge}
                      className="px-3! py-1.5! text-sm!"
                      onClick={() => edit((d) => mergeWithPrevious(d, lesson.key))}
                    >
                      {text.pdfImport.mergeShort}
                    </Button>
                  )}
                  <Button
                    variant="danger-quiet"
                    aria-label={`${text.pdfImport.remove}, ${name}`}
                    className="px-3! py-1.5! text-sm!"
                    onClick={() => edit((d) => removeLesson(d, lesson.key))}
                  >
                    {text.pdfImport.remove}
                  </Button>
                </div>
              </div>
            )
          })}
          <div>
            <Button variant="secondary" onClick={() => edit((d) => addLesson(d, chapter.key))}>
              {text.pdfImport.addLesson}
            </Button>
          </div>
        </section>
      ))}
      {draft.skipped.length > 0 && (
        <div>
          <h3 className="font-medium">{text.pdfImport.skipped}</h3>
          <ul className="text-ink-muted">
            {draft.skipped.map((s, i) => (
              <li key={i}>{text.pdfImport.skippedRow(s.title, s.from, s.to)}</li>
            ))}
          </ul>
        </div>
      )}
    </>
  )
}

/** Keeps what is being typed as text; the range is clamped and swapped only on blur or Enter. */
function PageInput({ label, value, onCommit }: { label: string; value: number; onCommit: (n: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null)
  const commit = () => {
    if (draft !== null && draft.trim() !== '' && Number.isFinite(Number(draft))) onCommit(Number(draft))
    setDraft(null)
  }
  return (
    <input
      type="number"
      aria-label={label}
      value={draft ?? String(value)}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => event.key === 'Enter' && commit()}
      className={`${inputClasses} w-16 text-center`}
    />
  )
}
