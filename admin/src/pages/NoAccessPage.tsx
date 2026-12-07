import { Button } from '../../../src/components/ui/Button.tsx'
import { Card } from '../../../src/components/ui/Card.tsx'
import { useAdminAuth } from '../auth/adminAuthContext.ts'
import { text } from '../text.ts'

/**
 * The account may not see this. On its own (a learner signed in) it offers
 * to sign out and use another account; inside the layout (a teacher on an
 * admin page) the sidebar already has that.
 */
export function NoAccessPage() {
  const auth = useAdminAuth()
  const standalone = auth.status === 'no-access'

  const message = (
    <p role="alert" className="text-danger">
      {text.noAccess}
    </p>
  )
  if (!standalone) return message

  return (
    <main className="flex min-h-screen items-center justify-center bg-paper p-6 text-ink">
      <Card className="flex w-full max-w-md flex-col gap-4">
        {message}
        <p className="text-sm text-ink-muted">{text.signedInAs(auth.email)}</p>
        <div>
          <Button variant="secondary" onClick={() => void auth.signOut()}>
            {text.signOut}
          </Button>
        </div>
      </Card>
    </main>
  )
}
