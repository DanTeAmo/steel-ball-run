/**
 * QA audit (architecture, dossiers, spoiler system).
 * Tests marked `it.fails` document CONFIRMED defects: the assertion states the correct behaviour
 * and currently fails. When a defect is fixed, Vitest will report the `it.fails` as failing —
 * turn it into a plain `it` then.
 */
import { describe, expect, it, vi } from 'vitest'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { routes } from '../../../src/app/router'
import { SpoilerProvider } from '../../../src/features/spoilers/SpoilerContext'
import {
  DEFAULT_SETTINGS,
  STORAGE_KEY,
  isChapterVisible,
  parseSettings,
  type SpoilerSettings,
} from '../../../src/features/spoilers/spoilerStore'
import { Sealed } from '../../../src/features/spoilers/Sealed'

function renderAt(path: string, settings: Partial<SpoilerSettings> = {}) {
  const initial = { ...DEFAULT_SETTINGS, configured: true, ...settings }
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  const utils = render(
    <SpoilerProvider initial={initial}>
      <RouterProvider router={router} />
    </SpoilerProvider>,
  )
  return { router, ...utils }
}

const stored = (s: Partial<SpoilerSettings>) =>
  JSON.stringify({ ...DEFAULT_SETTINGS, configured: true, ...s })

describe('spoilerStore edge cases (verified OK)', () => {
  it('parses hostile stored values conservatively', () => {
    expect(parseSettings('null')).toEqual(DEFAULT_SETTINGS) // JSON null -> TypeError -> caught
    expect(parseSettings('[]').maxChapter).toBe(0)
    expect(parseSettings('"text"').enabled).toBe(true)
    expect(parseSettings(JSON.stringify({ maxChapter: '50' })).maxChapter).toBe(0)
    expect(parseSettings(JSON.stringify({ maxChapter: -7 })).maxChapter).toBe(0)
    expect(parseSettings(JSON.stringify({ maxChapter: 12.6 })).maxChapter).toBe(13)
    expect(parseSettings('{"maxChapter":1e400}').maxChapter).toBe(0) // Infinity is not finite
    expect(parseSettings(JSON.stringify({ enabled: 'false' })).enabled).toBe(true)
    expect(parseSettings(JSON.stringify({ configured: 'yes' })).configured).toBe(false)
    expect(parseSettings(JSON.stringify({ revealed: 'dossier:x' })).revealed).toEqual([])
  })

  it('treats odd chapter inputs as hidden, never as visible', () => {
    const s = { ...DEFAULT_SETTINGS, maxChapter: 10 }
    expect(isChapterVisible(s, Number.NaN)).toBe(false)
    expect(isChapterVisible(s, 10.5)).toBe(false)
    expect(isChapterVisible(s, 0)).toBe(true)
    expect(isChapterVisible({ ...s, maxChapter: 95 }, 95)).toBe(true)
  })

  it('survives localStorage that throws on every access (Safari private mode, SecurityError)', async () => {
    const get = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError')
    })
    const set = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    try {
      render(
        <SpoilerProvider>
          <Sealed chapter={5} revealKey="k">
            <p>inside</p>
          </Sealed>
        </SpoilerProvider>,
      )
      expect(screen.queryByText('inside')).not.toBeInTheDocument()
      await userEvent.click(screen.getByRole('button', { name: /reveal this record/i }))
      expect(screen.getByText('inside')).toBeInTheDocument() // in-memory state still works
    } finally {
      get.mockRestore()
      set.mockRestore()
    }
  })
})

describe('sealed dossiers leak nothing on direct URL (verified OK)', () => {
  it('a sealed dossier opened by URL shows no name, art or alt text, and a neutral title', async () => {
    const { container } = renderAt('/dossiers/funny-valentine', { maxChapter: 10 })
    await screen.findByRole('heading', { level: 1, name: 'Sealed dossier' })
    const html = container.innerHTML
    expect(html).not.toMatch(/Valentine|Funny|ファニー|D4C|Dirty Deeds/i)
    expect(container.querySelector('img')).toBeNull()
    expect(document.title).toMatch(/^File D-004 \|/)
  })

  it('at chapter 20 no attribute or text on /dossiers names Lucy or Valentine', async () => {
    const { container } = renderAt('/dossiers', { maxChapter: 20 })
    await screen.findByRole('heading', { name: 'The Dossiers', level: 1 })
    // Relationship list is rendered by RelationshipNetwork beside the (lazy) graph.
    await screen.findByText('All shown connections')
    expect(container.innerHTML).not.toMatch(/Lucy|Valentine|ルーシー|ヴァレンタイン/)
  })

  it('the "sealed" line of a GatedList names no chapter numbers', async () => {
    renderAt('/dossiers/funny-valentine', { maxChapter: 25 })
    await screen.findByRole('heading', { level: 1, name: 'Funny Valentine' })
    for (const line of screen.getAllByText(/sealed beyond your progress/i)) {
      // Only the count may be numeric; no "ch." or chapter number.
      expect(line.textContent).not.toMatch(/ch\.|chapter/i)
    }
  })
})

describe('CONFIRMED: spoilers leak through citations and the colophon', () => {
  // CharacterPage.tsx:65 concatenates the sources of *all* abilities, sealed ones included.
  it(
    'Valentine dossier at ch. 25 must not cite the D4C article (ability first seen ch. 61)',
    async () => {
      const { container } = renderAt('/dossiers/funny-valentine', { maxChapter: 25 })
      await screen.findByRole('heading', { level: 1, name: 'Funny Valentine' })
      expect(container.textContent).not.toMatch(/Dirty Deeds Done Dirt Cheap/)
    },
  )

  it(
    'Gyro dossier at ch. 1 must not cite Ball Breaker (ch. 83) or the Saint’s Corpse',
    async () => {
      const { container } = renderAt('/dossiers/gyro-zeppeli', { maxChapter: 1 })
      await screen.findByRole('heading', { level: 1, name: 'Gyro Zeppeli' })
      expect(container.textContent).not.toMatch(/Ball Breaker|Saint.s Corpse/)
    },
  )

  it(
    'Lucy dossier at ch. 36 must not cite Ticket to Ride (ch. 71)',
    async () => {
      const { container } = renderAt('/dossiers/lucy-steel', { maxChapter: 36 })
      await screen.findByRole('heading', { level: 1, name: 'Lucy Steel' })
      expect(container.textContent).not.toMatch(/Ticket to Ride/)
    },
  )

  // AboutPage.tsx:127-138 and 165-177 list every source/asset title, ungated.
  it('About page at ch. 0 must not list Stand names or late characters', async () => {
    const { container } = renderAt('/about', { maxChapter: 0 })
    await screen.findByRole('heading', { level: 1, name: 'About the archive' })
    expect(container.textContent).not.toMatch(
      /Dirty Deeds Done Dirt Cheap|Ticket to Ride|Ball Breaker|Lucy Steel/,
    )
  })
})

describe('CONFIRMED: settings from another tab are overwritten (lost update)', () => {
  it('a stale tab does not clobber progress saved by another tab', async () => {
    localStorage.setItem(STORAGE_KEY, stored({ maxChapter: 0 }))
    render(
      <SpoilerProvider>
        <Sealed chapter={84} revealKey="test:secret">
          <p>the secret</p>
        </Sealed>
      </SpoilerProvider>,
    )
    // Another tab sets progress to chapter 50 (the browser fires `storage` here).
    const other = stored({ maxChapter: 50 })
    act(() => {
      localStorage.setItem(STORAGE_KEY, other)
      window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY, newValue: other }))
    })
    // This tab then unseals one record: it writes its whole stale object back.
    await userEvent.click(screen.getByRole('button', { name: /reveal this record/i }))
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).maxChapter).toBe(50)
  })
})

describe('CONFIRMED: RootLayout moves focus to <main> on in-section navigation', () => {
  // RootLayout.tsx:14-20 focuses <main> on every pathname change, including picking a stage
  // from the stage list (/race -> /race/:slug), which keeps the same page mounted.
  it('selecting a stage keeps keyboard focus in the stage list', async () => {
    const { router } = renderAt('/race', { enabled: false })
    const nav = await screen.findByRole('navigation', { name: 'Stages' })
    const link = within(nav).getAllByRole('link')[1]!
    await userEvent.click(link)
    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/race\/.+/))
    await waitFor(() => expect(link).toHaveAttribute('aria-current', 'true'))
    expect(document.activeElement).not.toBe(screen.getByRole('main'))
  })
})
