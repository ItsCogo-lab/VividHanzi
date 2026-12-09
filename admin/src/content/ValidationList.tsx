import { text } from '../text.ts'

/** What still blocks a draft (errors) or should be checked (warnings), under its preview. */
/** `onPick` makes each error a button (the editor jumps to where it is). */
export function ValidationList({ errors, warnings, onPick }: { errors: string[]; warnings: string[]; onPick?: (index: number) => void }) {
  return (
    <>
      {errors.length > 0 && (
        <div>
          <h3 className="font-medium text-danger">{text.topicSet.errors}</h3>
          <ul className="list-disc pl-5 text-danger">
            {errors.map((error, index) => (
              <li key={`${index}-${error}`}>
                {onPick ? (
                  <button type="button" onClick={() => onPick(index)} className="text-left underline-offset-2 hover:underline">
                    {error}
                  </button>
                ) : (
                  error
                )}
              </li>
            ))}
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
