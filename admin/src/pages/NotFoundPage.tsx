import { Link } from 'react-router'
import { text } from '../text.ts'

export function NotFoundPage() {
  return (
    <div className="flex flex-col gap-3">
      <p>{text.notFound}</p>
      <Link to="/" className="font-medium text-accent-strong underline">
        {text.backToDashboard}
      </Link>
    </div>
  )
}
