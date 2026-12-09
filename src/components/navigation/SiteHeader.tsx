import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import { useSpoilers } from '../../features/spoilers/useSpoilers'
import { TOTAL_CHAPTERS } from '../../features/spoilers/spoilerStore'
import { NAV_ITEMS } from './navItems'
import { SpeedLines, SpinMark } from '../graphics/Graphics'

function ProgressButton() {
  const { settings, setPanelOpen } = useSpoilers()
  const status = !settings.enabled
    ? 'Spoilers shown'
    : settings.maxChapter === 0
      ? 'Not started'
      : settings.maxChapter >= TOTAL_CHAPTERS
        ? 'Series finished'
        : `Read to ch. ${settings.maxChapter}`
  return (
    <button
      type="button"
      onClick={() => setPanelOpen(true)}
      className="flex min-h-11 items-center gap-2 border-2 border-lime px-3 py-1.5 text-lime transition-colors hover:bg-lime hover:text-ink"
      aria-label={`Reading progress: ${status}. Open spoiler settings.`}
    >
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
        <circle cx="7" cy="7" r="6" fill="none" stroke="currentColor" />
        <path
          d={`M7 7 L7 1 A6 6 0 ${settings.maxChapter / TOTAL_CHAPTERS > 0.5 ? 1 : 0} 1 ${
            7 + 6 * Math.sin((settings.maxChapter / TOTAL_CHAPTERS) * Math.PI * 2 - 1e-6)
          } ${7 - 6 * Math.cos((settings.maxChapter / TOTAL_CHAPTERS) * Math.PI * 2 - 1e-6)} Z`}
          fill="currentColor"
          opacity={settings.enabled ? 1 : 0}
        />
      </svg>
      <span className="catalog">{status}</span>
    </button>
  )
}

export function SiteHeader() {
  const location = useLocation()
  // The menu belongs to the page it was opened on, so navigating closes it.
  const [openOn, setOpenOn] = useState<string | null>(null)
  const open = openOn === location.pathname
  const setOpen = (v: boolean | ((o: boolean) => boolean)) =>
    setOpenOn((cur) => {
      const was = cur === location.pathname
      return (typeof v === 'function' ? v(was) : v) ? location.pathname : null
    })

  const toggle = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    // Focus moves into the menu; Escape closes it and gives focus back to the menu button.
    menu.current?.querySelector<HTMLElement>('a')?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpenOn(null)
      toggle.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open])

  return (
    <header className="on-coal relative z-40 bg-ink text-ivory">
      <div className="mx-auto flex h-16 max-w-[1800px] items-center justify-between gap-6 px-4 sm:px-8">
        <Link
          to="/"
          className="group flex min-h-11 items-center gap-3"
          aria-label="Steel Ball Run archive, home"
        >
          <SpinMark
            size={30}
            className="text-lime transition-transform duration-500 group-hover:rotate-[200deg]"
          />
          <span className="poster text-[1.7rem] leading-none tracking-tight">Steel Ball Run</span>
          <span className="catalog hidden text-dust-light xl:inline">Transcontinental Archive</span>
        </Link>

        <nav aria-label="Primary" className="hidden lg:block">
          <ul className="flex items-stretch">
            {NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  className={({ isActive }) =>
                    `flex h-16 items-center gap-2 px-5 font-poster text-lg font-extrabold uppercase tracking-wide transition-colors ${
                      isActive ? 'bg-lime text-ink' : 'hover:bg-ivory/10'
                    }`
                  }
                >
                  {item.no && <span className="font-mono text-[0.7rem] opacity-60">{item.no}</span>}
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-3">
          <div className="hidden sm:block">
            <ProgressButton />
          </div>
          <button
            ref={toggle}
            type="button"
            className="flex size-11 items-center justify-center bg-lime text-ink lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => setOpen((o) => !o)}
          >
            <svg width="22" height="14" viewBox="0 0 22 14" aria-hidden="true">
              {open ? (
                <path d="M3 1l16 12M3 13L19 1" stroke="currentColor" strokeWidth="2.5" />
              ) : (
                <path d="M0 1h22M0 7h22M8 13h14" stroke="currentColor" strokeWidth="2.5" />
              )}
            </svg>
          </button>
        </div>
      </div>

      {open && (
        <div
          id="mobile-menu"
          ref={menu}
          className="menu-enter on-coal fixed inset-x-0 top-16 bottom-0 z-40 overflow-y-auto bg-purple text-ivory lg:hidden"
        >
          <SpeedLines
            className="pointer-events-none absolute inset-0 h-full w-full text-ink/25"
            cx={100}
            cy={0}
          />
          <nav aria-label="Primary mobile" className="relative px-6 py-8">
            <ul>
              {NAV_ITEMS.map((item) => (
                <li key={item.to} className="border-b-2 border-ink">
                  <NavLink
                    to={item.to}
                    // The current section's own link also closes the menu.
                    onClick={() => setOpenOn(null)}
                    className={({ isActive }) =>
                      `flex items-baseline gap-4 py-3 poster text-6xl ${isActive ? 'text-lime' : ''}`
                    }
                  >
                    <span className="w-8 font-mono text-sm text-ivory/70">{item.no}</span>
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
            <div className="mt-8">
              <ProgressButton />
            </div>
          </nav>
        </div>
      )}
    </header>
  )
}
