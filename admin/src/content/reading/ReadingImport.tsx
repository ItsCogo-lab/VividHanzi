import { useId, useState } from 'react'
import { Button } from '../../../../src/components/ui/Button.tsx'
import { fromLegacyReading, type ReadingContent } from '../../../../src/features/content/reading.ts'
import { parseReadings } from '../../../../src/features/readings/reading.ts'
import { text } from '../../text.ts'

type Props = {
  /** Gets the whole reading of the JSON, once the teacher has confirmed the replacement. */
  onImport: (content: ReadingContent) => void
}

/** The old JSON format of readings, for private drafts: copyrighted textbook text is never submitted. */
export function ReadingImport({ onImport }: Props) {
  const id = useId()
  const [json, setJson] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [parsed, setParsed] = useState<ReadingContent | null>(null)

  const parse = () => {
    setParsed(null)
    try {
      const readings = parseReadings(json)
      if (readings.length > 1) setError(text.reading.import.onlyOne)
      else {
        setError(null)
        setParsed(fromLegacyReading(readings[0]!))
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : text.error)
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-ink-muted">{text.reading.import.copyright}</p>
      <details className="rounded-xl border border-line p-3">
        <summary className="cursor-pointer font-medium">
          {text.reading.import.summary}
        </summary>
        <div className="mt-3 flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <label htmlFor={`${id}-json`} className="font-medium">
              {text.reading.import.json}
            </label>
            <textarea
              id={`${id}-json`}
              value={json}
              onChange={(event) => {
                setJson(event.target.value)
                setParsed(null)
              }}
              rows={6}
              className="w-full rounded-xl border border-line bg-surface px-3 py-2 font-mono text-sm"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor={`${id}-file`} className="text-sm font-medium">
              {text.reading.import.file}
            </label>
            <input
              id={`${id}-file`}
              type="file"
              accept=".json,application/json"
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file)
                  void file.text().then(
                    (content) => {
                      setJson(content)
                      setParsed(null)
                      setError(null)
                    },
                    () => setError(text.reading.import.fileError),
                  )
              }}
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {parsed ? (
              <>
                <p className="font-medium">{text.reading.import.replaceAsk}</p>
                <Button
                  variant="danger"
                  onClick={() => {
                    onImport(parsed)
                    setParsed(null)
                    setJson('')
                  }}
                >
                  {text.reading.replace}
                </Button>
                <Button variant="secondary" onClick={() => setParsed(null)}>
                  {text.reading.cancel}
                </Button>
              </>
            ) : (
              <Button
                variant="secondary"
                disabled={json.trim() === ''}
                onClick={parse}
              >
                {text.reading.import.run}
              </Button>
            )}
          </div>
          {error && (
            <p role="alert" className="text-danger">
              {error}
            </p>
          )}
        </div>
      </details>
    </div>
  )
}
