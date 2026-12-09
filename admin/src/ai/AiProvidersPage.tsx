import { useEffect, useState } from 'react'
import { Button } from '../../../src/components/ui/Button.tsx'
import { PageHeader } from '../../../src/components/ui/PageHeader.tsx'
import { isAllowedKeySecret } from '../../../supabase/functions/ai-fill/request.ts'
import { useAdminAuth } from '../auth/adminAuthContext.ts'
import { text } from '../text.ts'
import { deleteAiProvider, listAiProviders, saveAiProvider, setActiveAiProvider, type AiProvider } from './aiApi.ts'

const inputClasses = 'w-full rounded-xl border border-line bg-surface px-3 py-2'
const SAMPLE_URLS = [
  'https://api.openai.com/v1',
  'https://api.deepseek.com/v1',
  'https://generativelanguage.googleapis.com/v1beta/openai',
  'https://api.groq.com/openai/v1',
  'https://openrouter.ai/api/v1',
]
const EMPTY = { name: '', base_url: '', model: '', key_secret: '' }

export function AiProvidersPage() {
  const auth = useAdminAuth()
  const client = auth.status === 'ready' ? auth.client : null
  const [providers, setProviders] = useState<AiProvider[] | null>(null)
  const [reload, setReload] = useState(0)
  const [loadFailed, setLoadFailed] = useState(false)
  const [actionFailed, setActionFailed] = useState(false)
  const [form, setForm] = useState(EMPTY)
  const [editingId, setEditingId] = useState<string | null>(null)

  useEffect(() => {
    if (!client) return
    let cancelled = false
    listAiProviders(client).then(
      (list) => !cancelled && (setProviders(list), setLoadFailed(false)),
      () => !cancelled && setLoadFailed(true),
    )
    return () => {
      cancelled = true
    }
  }, [client, reload])

  if (!client) return null
  const act = async (action: () => Promise<void>) => {
    setActionFailed(false)
    try {
      await action()
      setReload((n) => n + 1)
      return true
    } catch {
      setActionFailed(true)
      return false
    }
  }
  const secretInvalid = form.key_secret !== '' && !isAllowedKeySecret(form.key_secret)
  const urlInvalid = form.base_url !== '' && !form.base_url.trim().startsWith('https://')
  const complete = Object.values(form).every((v) => v.trim() !== '') && !secretInvalid && !urlInvalid
  const field = (key: keyof typeof EMPTY, label: string) => (
    <label className="flex flex-col gap-1 font-medium">
      {label}
      <input
        value={form[key]}
        onChange={(event) => setForm({ ...form, [key]: event.target.value })}
        aria-invalid={(key === 'key_secret' && secretInvalid) || (key === 'base_url' && urlInvalid)}
        autoComplete="off"
        className={`${inputClasses} font-normal`}
      />
    </label>
  )

  return (
    <>
      <PageHeader title={text.navAi} />
      {(loadFailed || actionFailed) && (
        <p role="alert" className="mb-4 text-danger">
          {loadFailed ? text.ai.loadError : text.ai.actionError}
        </p>
      )}
      {providers && (
        <table className="mb-6 w-full rounded-xl border border-line bg-surface text-left">
          <thead>
            <tr className="border-b border-line text-sm text-ink-muted">
              {text.ai.columns.map((header) => (
                <th key={header} scope="col" className="py-2 pr-4 font-medium">
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {providers.map((p) => (
              <tr key={p.id}>
                <td className="py-2 pr-4">{p.name}</td>
                <td className="py-2 pr-4">{p.base_url}</td>
                <td className="py-2 pr-4">{p.model}</td>
                <td className="py-2 pr-4 font-mono text-sm">{p.key_secret}</td>
                <td className="py-2 pr-4">
                  {p.is_active ? (
                    text.ai.active
                  ) : (
                    <Button variant="secondary" aria-label={`${text.ai.activateShort} ${p.name}`} onClick={() => void act(() => setActiveAiProvider(client, p.id))}>{text.ai.activate}</Button>
                  )}
                  <Button
                    variant="secondary"
                    className="ml-2"
                    aria-label={`${text.ai.edit} ${p.name}`}
                    onClick={() => {
                      setEditingId(p.id)
                      setForm({ name: p.name, base_url: p.base_url, model: p.model, key_secret: p.key_secret })
                    }}
                  >
                    {text.ai.edit}
                  </Button>
                  <Button
                    variant="danger-quiet"
                    className="ml-2"
                    aria-label={`${text.ai.delete} ${p.name}`}
                    onClick={() =>
                      void act(() => deleteAiProvider(client, p.id)).then((ok) => {
                        if (ok && editingId === p.id) (setEditingId(null), setForm(EMPTY))
                      })
                    }
                  >
                    {text.ai.delete}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <form
        className="flex max-w-md flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault()
          if (!complete) return
          void act(() => saveAiProvider(client, editingId ? { ...form, id: editingId } : form)).then((ok) => {
            if (!ok) return
            setForm(EMPTY)
            setEditingId(null)
          })
        }}
      >
        {editingId && <p className="font-medium">{text.ai.editing}</p>}
        {field('name', text.ai.name)}
        {field('base_url', text.ai.baseUrl)}
        {field('model', text.ai.model)}
        {field('key_secret', text.ai.keySecret)}
        {urlInvalid && (
          <p role="alert" className="text-danger">
            {text.ai.baseUrlInvalid}
          </p>
        )}
        {secretInvalid && (
          <p role="alert" className="text-danger">
            {text.ai.keySecretInvalid}
          </p>
        )}
        <div className="flex gap-3">
          <Button type="submit" variant="primary" disabled={!complete}>
            {text.ai.save}
          </Button>
          {editingId && (
            <Button
              variant="secondary"
              onClick={() => {
                setEditingId(null)
                setForm(EMPTY)
              }}
            >
              {text.ai.cancel}
            </Button>
          )}
        </div>
      </form>
      <p className="mt-6 text-sm text-ink-muted">
        {text.ai.secretsNote} <code>{text.ai.secretsCommand}</code>
      </p>
      <p className="mt-2 text-sm text-ink-muted">{text.ai.sampleUrls}</p>
      <ul className="list-disc pl-5 font-mono text-sm text-ink-muted">
        {SAMPLE_URLS.map((url) => (
          <li key={url}>{url}</li>
        ))}
      </ul>
    </>
  )
}
