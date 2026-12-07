import { useId } from 'react'
import { useDictionary, useLoadItems } from '../../../../src/features/dictionary/dictionaryContext.ts'
import { getStudyItem } from '../../../../src/features/dictionary/studyItem.ts'
import { toTopicStudySet, validateTopicSet, type TopicSetContent } from '../../../../src/features/content/topicSet.ts'
import { countSetItems } from '../../../../src/features/studySets/studySets.ts'
import { text } from '../../text.ts'

/**
 * How a topic set will look in the learner app, with what still blocks it
 * (errors) or should be checked (warnings). Used by the editor and the review page.
 *
 * The learner app's SetCard needs the learner's progress and My Studies, which
 * the admin app doesn't have, so this card only shows what a set itself holds.
 */
export function TopicSetPreview({ slug, content }: { slug: string; content: TopicSetContent }) {
  const titleId = useId()
  const status = useLoadItems(content.itemIds)
  const dictionary = useDictionary()
  const set = toTopicStudySet(slug, content, { retired: false })
  const { words, characters } = countSetItems(set)

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-4">
      <h2 id={titleId} className="text-lg font-semibold">
        {text.topicSet.preview}
      </h2>
      <article className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 shadow-sm">
        <div className="flex items-start gap-4">
          <span
            aria-hidden="true"
            className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-accent-soft font-hanzi text-2xl text-accent-strong"
          >
            {set.icon}
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="text-lg font-semibold">{set.name}</h3>
            <p className="text-sm text-ink-muted">{text.topicSet.itemCount(words, characters)}</p>
          </div>
        </div>
        {set.description && <p>{set.description}</p>}
      </article>
      {status === 'loading' ? (
        <p role="status" className="text-ink-muted">
          {text.topicSet.loadingEntries}
        </p>
      ) : (
        <Validation
          content={content}
          hasItem={(id) => getStudyItem(dictionary, id) !== undefined}
          loadFailed={status === 'error'}
        />
      )}
    </section>
  )
}

function Validation({
  content,
  hasItem,
  loadFailed,
}: {
  content: TopicSetContent
  hasItem: Parameters<typeof validateTopicSet>[1]
  loadFailed: boolean
}) {
  const { errors, warnings } = validateTopicSet(content, hasItem)
  return (
    <div className="flex flex-col gap-3">
      {loadFailed && (
        <p role="alert" className="text-danger">
          {text.topicSet.entriesUnavailable}
        </p>
      )}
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
    </div>
  )
}
