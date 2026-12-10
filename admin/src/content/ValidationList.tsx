import { text } from '../text.ts'

/** What still blocks a draft (errors) or should be checked (warnings), under its preview. */
/** `onPick` makes each error a button (the editor jumps to where it is). */
export function ValidationList({
  errors,
  warnings,
  onPick,
  hideHeading = false,
}: {
  errors: string[]
  warnings: string[]
  onPick?: (index: number) => void
  /** The caller already titles the errors */
  hideHeading?: boolean
}) {
  // The same message at many places (a name without pinyin in every turn) is listed once, with how many times it occurs
  const grouped = new Map<string, { index: number; count: number }>()
  errors.forEach((error, index) => {
    const seen = grouped.get(error)
    if (seen) seen.count++
    else grouped.set(error, { index, count: 1 })
  })
  return (
    <>
      {errors.length > 0 && (
        <div>
          {!hideHeading && <h3 className="font-medium text-danger">{text.topicSet.errors}</h3>}
          <ul className="list-disc pl-5 text-danger">
            {[...grouped].map(([error, { index, count }]) => {
              const label = count > 1 ? `${error}${text.topicSet.repeated(count)}` : error
              return (
                <li key={error}>
                  {onPick ? (
                    // inline, not inline-block: the list bullet stays on the first line of a wrapped message
                    <button type="button" onClick={() => onPick(index)} className="inline text-left underline-offset-2 hover:underline">
                      {label}
                    </button>
                  ) : (
                    label
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      )}
      {warnings.length > 0 && (
        <div>
          <h3 className="font-medium">{text.topicSet.warnings}</h3>
          <ul className="list-disc pl-5 text-ink-muted">
            {warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </div>
      )}
      {errors.length === 0 && warnings.length === 0 && <p className="text-ink-muted">{text.topicSet.valid}</p>}
    </>
  )
}
