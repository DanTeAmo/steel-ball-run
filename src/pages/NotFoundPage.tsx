import { Link } from 'react-router'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

export default function NotFoundPage({ what = 'page' }: { what?: string }) {
  useDocumentTitle('Not in the archive')
  return (
    <div className="mx-auto max-w-3xl px-4 py-28 sm:px-8">
      <p className="catalog text-dust">Record 404</p>
      <h1 className="mt-2 text-6xl leading-none">Not in the archive</h1>
      <p className="mt-6 text-lg leading-relaxed">
        No {what} is filed under this address. It may have been mistyped, or the link may be out of
        date.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link to="/" className="btn btn-primary">
          Go to the archive home
        </Link>
        <Link to="/race" className="btn">
          The Race
        </Link>
        <Link to="/dossiers" className="btn">
          The Dossiers
        </Link>
        <Link to="/spin" className="btn">
          The Spin
        </Link>
      </div>
    </div>
  )
}
