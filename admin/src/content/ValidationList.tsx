import { text } from '../text.ts'

/** What still blocks a draft (errors) or should be checked (warnings), under its preview. */
export function ValidationList({ errors, warnings }: { errors: string[]; warnings: string[] }) {
  return (
    <>
      {errors.length > 0 && (
        <div>
          <h3 className="font-medium text-danger">{text.topicSet.errors}</h3>
          <ul className="list-disc pl-5 text-danger">
            {errors.map((error) => (
              <li key={error}>{error}</li>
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
