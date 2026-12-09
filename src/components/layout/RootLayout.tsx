import { useEffect, useRef } from 'react'
import { Outlet, ScrollRestoration, useLocation, useNavigation } from 'react-router'
import { SiteHeader } from '../navigation/SiteHeader'
import { SiteFooter } from './SiteFooter'
import { SpoilerPanel } from '../../features/spoilers/SpoilerPanel'

export function RootLayout() {
  const location = useLocation()
  const navigation = useNavigation()
  const mainRef = useRef<HTMLElement>(null)
  const first = useRef(true)

  // Move focus to the main region after client-side navigation so screen readers announce it.
  // A control that is still on the page inside <main> (e.g. the stage list when a stage is
  // picked) keeps focus: the page did not change, only what it shows.
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    const active = document.activeElement
    if (active && active !== mainRef.current && mainRef.current?.contains(active)) return
    mainRef.current?.focus({ preventScroll: true })
  }, [location.pathname])

  const section = location.pathname.split('/')[1] || 'home'

  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main"
        className="sr-only z-50 bg-coal px-4 py-2 text-paper focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <SiteHeader />
      <div
        aria-hidden="true"
        className={`fixed top-0 left-0 z-50 h-0.5 bg-blood transition-[width,opacity] duration-500 ${
          navigation.state === 'loading' ? 'w-2/3 opacity-100' : 'w-full opacity-0'
        }`}
      />
      <main
        id="main"
        ref={mainRef}
        tabIndex={-1}
        data-section={section}
        className="page-enter flex-1 outline-none"
        key={section}
      >
        <Outlet />
      </main>
      <SiteFooter />
      <SpoilerPanel />
      <ScrollRestoration />
    </div>
  )
}
