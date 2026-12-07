import { useId } from 'react'
import { text } from '../text.ts'

type SourceFieldsProps = {
  source: string
  confirmed: boolean
  onSourceChange: (source: string) => void
  onConfirmedChange: (confirmed: boolean) => void
}

/** Where the content comes from, and the author's confirmation that it may be published. */
export function SourceFields({ source, confirmed, onSourceChange, onConfirmedChange }: SourceFieldsProps) {
  const id = useId()
  return (
    <fieldset className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-source`} className="font-medium">
          {text.source.label}
        </label>
        <input
          id={`${id}-source`}
          value={source}
          onChange={(event) => onSourceChange(event.target.value)}
          aria-describedby={`${id}-source-hint`}
          className="w-full rounded-xl border border-line bg-surface px-3 py-2"
        />
        <p id={`${id}-source-hint`} className="text-sm text-ink-muted">
          {text.source.hint}
        </p>
      </div>
      <div className="flex items-start gap-3">
        <input
          id={`${id}-confirm`}
          type="checkbox"
          checked={confirmed}
          onChange={(event) => onConfirmedChange(event.target.checked)}
          aria-describedby={`${id}-confirm-hint`}
          className="mt-1 size-5 shrink-0 accent-accent"
        />
        <div>
          <label htmlFor={`${id}-confirm`} className="font-medium">
            {text.source.confirm}
          </label>
          <p id={`${id}-confirm-hint`} className="text-sm text-ink-muted">
            {text.source.confirmHint}
          </p>
        </div>
      </div>
    </fieldset>
  )
}
