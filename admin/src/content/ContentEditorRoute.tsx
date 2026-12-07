import { useEffect, useState } from 'react'
import { useParams, useSearchParams } from 'react-router'
import { Button } from '../../../src/components/ui/Button.tsx'
import { PageHeader } from '../../../src/components/ui/PageHeader.tsx'
import type { ContentKind } from '../../../src/features/content/types.ts'
import { useAdminAuth } from '../auth/adminAuthContext.ts'
import { text } from '../text.ts'
import { getContentKind } from './contentApi.ts'
import { NewTopicSetPage, TopicSetEditorPage } from './topicSet/TopicSetEditorPage.tsx'

type Loaded = { state: 'loading' } | { state: 'error' } | { state: 'missing' } | { state: 'ready'; kind: ContentKind }

/**
 * `/content/new?kind=…` and `/content/:id`: opens the editor for the kind of
 * content. A new item without a kind is a topic set, as before grammar notes.
 */
export function ContentEditorRoute() {
  const { id } = useParams()
  const [params] = useSearchParams()
  if (id === undefined) {
    return params.get('kind') === 'grammar' ? <GrammarEditorPlaceholder /> : <NewTopicSetPage />
  }
  // A new key per id: never show the editor of the previous item's kind
  return <ExistingContentEditor key={id} id={id} />
}

function ExistingContentEditor({ id }: { id: string }) {
  const auth = useAdminAuth()
  const [loaded, setLoaded] = useState<Loaded>({ state: 'loading' })
  const [loadCount, setLoadCount] = useState(0)
  const client = auth.status === 'ready' ? auth.client : null

  useEffect(() => {
    if (!client) return
    let cancelled = false
    getContentKind(client, id).then(
      (kind) => !cancelled && setLoaded(kind ? { state: 'ready', kind } : { state: 'missing' }),
      () => !cancelled && setLoaded({ state: 'error' }),
    )
    return () => {
      cancelled = true
    }
  }, [client, id, loadCount])

  if (!client) return null

  switch (loaded.state) {
    case 'loading':
      return (
        <p role="status" className="text-ink-muted">
          {text.loading}
        </p>
      )
    case 'error':
      return (
        <div className="flex items-center gap-3">
          <p role="alert" className="text-danger">
            {text.topicSet.loadError}
          </p>
          <Button
            onClick={() => {
              setLoaded({ state: 'loading' })
              setLoadCount((n) => n + 1)
            }}
          >
            {text.retry}
          </Button>
        </div>
      )
    case 'missing':
      return <p className="text-ink-muted">{text.topicSet.notFound}</p>
    case 'ready':
      switch (loaded.kind) {
        case 'topic_set':
          return <TopicSetEditorPage />
        case 'grammar':
          return <GrammarEditorPlaceholder />
        case 'reading':
          return <p className="text-ink-muted">{text.topicSet.unsupportedKind}</p>
      }
  }
}

/** Stands in for the grammar editor until it is built (admin plan 3, Task 5). */
function GrammarEditorPlaceholder() {
  return <PageHeader title={text.grammar.editor} />
}
