import { toReading, validateReading, type ReadingContent } from '../../../../src/features/content/reading.ts'
import { ReadingView } from '../../../../src/features/readings/components/ReadingView.tsx'
import { text } from '../../text.ts'
import { ValidationList } from '../ValidationList.tsx'

/**
 * How a reading will look in the learner app (in Vietnamese), with what still
 * blocks it or should be checked. The learner's own `ReadingView`, in its
 * `preview` mode: no "learn" button or dictionary link, which need the
 * learner app's providers and routes.
 */
export function ReadingPreview({
  content,
  showChecks = true,
}: {
  slug: string
  content: ReadingContent
  /** The editor shows the errors in its check tab; the review page keeps them here. */
  showChecks?: boolean
}) {
  const { errors, warnings } = validateReading(content)
  return (
    <div className="flex flex-col gap-4">
      {content.paragraphs.length === 0 ? (
        <p className="text-ink-muted">{text.reading.noContent}</p>
      ) : (
        <ReadingView reading={toReading(content, 'vi')} preview />
      )}
      {showChecks && <ValidationList errors={errors} warnings={warnings} />}
    </div>
  )
}
