import { Button } from '../../../src/components/ui/Button.tsx'
import { Card } from '../../../src/components/ui/Card.tsx'
import { useAdminAuth } from '../auth/adminAuthContext.ts'
import { text } from '../text.ts'

/** Signed in, but the role could not be read (network or server error). */
export function LoadErrorPage() {
  const { retry, signOut } = useAdminAuth()
  return (
    <main className="flex min-h-screen items-center justify-center bg-paper p-6 text-ink">
      <Card className="flex w-full max-w-md flex-col gap-4">
        <p role="alert" className="text-danger">
          {text.loadError}
        </p>
        <div className="flex gap-2">
          <Button onClick={() => void retry()}>{text.retry}</Button>
          <Button variant="secondary" onClick={() => void signOut()}>
            {text.signOut}
          </Button>
        </div>
      </Card>
    </main>
  )
}
