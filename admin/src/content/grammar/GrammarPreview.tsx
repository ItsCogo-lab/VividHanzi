import { useId } from 'react'
import { pickLocalized } from '../../../../src/features/content/localized.ts'
import { linkableReference, validateGrammar, type GrammarContent } from '../../../../src/features/content/grammar.ts'
import { text } from '../../text.ts'
import { ValidationList } from '../ValidationList.tsx'

/**
 * How a grammar note will read in the learner app (in Vietnamese), with what
 * still blocks it or should be checked. Plain admin markup: the learner app's
 * grammar components need its providers, which the admin app doesn't have.
 * `extraErrors` are the editor's own (e.g. a half-filled reference link).
 */
export function GrammarPreview({
  content,
  extraErrors = [],
}: {
  slug: string
  content: GrammarContent
  extraErrors?: readonly string[]
}) {
  const titleId = useId()
  const validation = validateGrammar(content)
  const errors = [...validation.errors, ...extraErrors]
  const { warnings } = validation
  // As learners will see it: no link unless it is an http(s) URL with a title
  const reference = linkableReference(content.reference)

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-4">
      <h2 id={titleId} className="text-lg font-semibold">
        {text.topicSet.preview}
      </h2>
      <article className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 shadow-sm">
        <div className="flex items-baseline gap-3">
          <span className="font-hanzi text-2xl text-accent-strong">{content.word}</span>
          <span className="text-ink-muted">{content.pinyin}</span>
        </div>
        <h3 className="text-lg font-semibold">{pickLocalized(content.title, 'vi')}</h3>
        <p className="font-hanzi rounded-xl bg-paper px-3 py-2">{content.pattern}</p>
        <p className="whitespace-pre-line">{pickLocalized(content.explanation, 'vi')}</p>
        <div className="flex flex-col gap-2">
          <h4 className="font-medium">{text.grammar.examples}</h4>
          {content.examples.length === 0 ? (
            <p className="text-ink-muted">{text.grammar.noExamples}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {content.examples.map((example, index) => (
                <li key={index} className="flex flex-col">
                  <span className="font-hanzi text-lg">{example.zh}</span>
                  <span>{pickLocalized(example.translation, 'vi')}</span>
                  <span className="text-sm text-ink-muted">
                    {'tatoebaId' in example
                      ? text.grammar.tatoeba(example.tatoebaId, example.author)
                      : text.grammar.ownExample}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        {reference && (
          <p className="text-sm">
            {text.grammar.reference}:{' '}
            <a href={reference.url} target="_blank" rel="noreferrer" className="text-accent-strong hover:underline">
              {reference.title}
            </a>
          </p>
        )}
      </article>
      <div className="flex flex-col gap-3">
        <ValidationList errors={errors} warnings={warnings} />
      </div>
    </section>
  )
}
