import { isRouteErrorResponse, Link, useRouteError } from 'react-router'

/** Shown when a page throws or a lazy chunk fails to load (e.g. after a redeploy). */
export function RouteError() {
  const error = useRouteError()
  const chunk =
    error instanceof Error && /dynamically imported module|Failed to fetch/i.test(error.message)
  const message = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error
      ? error.message
      : 'Unknown error'
  return (
    <div className="mx-auto max-w-3xl px-4 py-28 sm:px-8">
      <p className="catalog text-blood">Archive fault</p>
      <h1 className="mt-2 font-display text-5xl leading-none">This record could not be opened</h1>
      <p className="mt-6 text-lg leading-relaxed">
        {chunk
          ? 'Part of the archive failed to load, often because the site was updated while this tab was open. Reload the page to fetch the latest version.'
          : 'Something went wrong while showing this page. Reload, or return to the archive home.'}
      </p>
      <pre className="mt-6 overflow-x-auto border border-coal/30 p-3 font-mono text-xs text-dust">
        {message}
      </pre>
      <div className="mt-8 flex gap-3">
        <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
          Reload the page
        </button>
        <Link to="/" className="btn" reloadDocument>
          Archive home
        </Link>
      </div>
    </div>
  )
}
