import { useId, useState, type FormEvent } from 'react'
import { Button } from '../../../src/components/ui/Button.tsx'
import { Card } from '../../../src/components/ui/Card.tsx'
import { useAdminAuth } from '../auth/adminAuthContext.ts'
import { text } from '../text.ts'

type EmailState = 'idle' | 'sending' | 'sent' | 'error'

/** Sign in with Google or with a link sent by email. */
export function SignInPage() {
  const { signInWithGoogle, sendEmailLink } = useAdminAuth()
  const [email, setEmail] = useState('')
  const [emailState, setEmailState] = useState<EmailState>('idle')
  const [googleError, setGoogleError] = useState(false)
  const emailId = useId()

  const continueWithGoogle = async () => {
    setGoogleError(false)
    try {
      await signInWithGoogle()
    } catch {
      setGoogleError(true)
    }
  }

  const submitEmail = async (event: FormEvent) => {
    event.preventDefault()
    if (email.trim() === '') return
    setEmailState('sending')
    try {
      await sendEmailLink(email.trim())
      setEmailState('sent')
    } catch {
      setEmailState('error')
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-paper p-6 text-ink">
      <Card className="flex w-full max-w-md flex-col gap-5">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold">{text.signInTitle}</h1>
          <p className="text-sm text-ink-muted">{text.signInDescription}</p>
        </div>
        <div>
          <Button onClick={() => void continueWithGoogle()}>{text.signInGoogle}</Button>
          {googleError && (
            <p role="alert" className="mt-2 text-sm text-danger">
              {text.error}
            </p>
          )}
        </div>
        <form onSubmit={(event) => void submitEmail(event)} className="flex flex-col gap-1.5">
          <label htmlFor={emailId} className="font-medium">
            {text.emailLabel}
          </label>
          <div className="flex gap-2">
            <input
              id={emailId}
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value)
                setEmailState('idle')
              }}
              className="min-w-0 flex-1 rounded-xl border border-line bg-surface px-4 py-2.5"
            />
            <Button type="submit" variant="secondary" disabled={emailState === 'sending' || email.trim() === ''}>
              {text.sendLink}
            </Button>
          </div>
          {emailState === 'sent' && (
            <p role="status" className="text-sm text-success">
              {text.linkSent}
            </p>
          )}
          {emailState === 'error' && (
            <p role="alert" className="text-sm text-danger">
              {text.error}
            </p>
          )}
        </form>
      </Card>
    </main>
  )
}
