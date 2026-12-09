import { describe, expect, it } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { routes } from '../../src/app/router'
import { SpoilerProvider } from '../../src/features/spoilers/SpoilerContext'
import {
  DEFAULT_SETTINGS,
  STORAGE_KEY,
  isChapterVisible,
  parseSettings,
  type SpoilerSettings,
} from '../../src/features/spoilers/spoilerStore'
import { Sealed } from '../../src/features/spoilers/Sealed'

function renderAt(path: string, settings: Partial<SpoilerSettings> = {}) {
  const initial = { ...DEFAULT_SETTINGS, configured: true, ...settings }
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(
    <SpoilerProvider initial={initial}>
      <RouterProvider router={router} />
    </SpoilerProvider>,
  )
  return router
}

describe('spoiler settings store', () => {
  it('falls back to defaults on missing or corrupt storage', () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS)
    expect(parseSettings('{not json')).toEqual(DEFAULT_SETTINGS)
  })

  it('clamps chapters and drops junk keys', () => {
    const s = parseSettings(JSON.stringify({ enabled: true, maxChapter: 400, revealed: ['a', 3] }))
    expect(s.maxChapter).toBe(95)
    expect(s.revealed).toEqual(['a'])
  })

  it('shows content up to the reader chapter, or when unsealed individually', () => {
    const s = { ...DEFAULT_SETTINGS, maxChapter: 30, revealed: ['x'] }
    expect(isChapterVisible(s, 30)).toBe(true)
    expect(isChapterVisible(s, 31)).toBe(false)
    expect(isChapterVisible(s, 31, 'x')).toBe(true)
    expect(isChapterVisible({ ...s, enabled: false }, 95)).toBe(true)
  })
})

describe('<Sealed>', () => {
  it('hides content and reveals one record on request, persisting the choice', async () => {
    render(
      <SpoilerProvider initial={{ ...DEFAULT_SETTINGS, maxChapter: 10, configured: true }}>
        <Sealed chapter={84} revealKey="test:secret">
          <p>the secret</p>
        </Sealed>
      </SpoilerProvider>,
    )
    expect(screen.queryByText('the secret')).not.toBeInTheDocument()
    expect(screen.getByText(/chapter 84/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /reveal this record/i }))
    expect(screen.getByText('the secret')).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).revealed).toContain('test:secret')
  })
})

describe('spoiler protection across pages', () => {
  it('a reader at chapter 0 sees no character names in the dossiers', async () => {
    renderAt('/dossiers', { maxChapter: 0 })
    await screen.findByRole('heading', { name: 'The Dossiers', level: 1 })
    const main = screen.getByRole('main')
    for (const name of [
      'Johnny Joestar',
      'Gyro Zeppeli',
      'Diego Brando',
      'Funny Valentine',
      'Lucy Steel',
    ])
      expect(within(main).queryByText(name)).not.toBeInTheDocument()
    expect(within(main).getAllByText(/sealed until/i).length).toBe(5)
  })

  it('search cannot leak a sealed name', async () => {
    renderAt('/dossiers', { maxChapter: 30 })
    await screen.findByRole('heading', { name: 'The Dossiers', level: 1 })
    await userEvent.type(screen.getByRole('searchbox'), 'Lucy')
    expect(screen.getByText(/No file matches/)).toBeInTheDocument()
  })

  it('at chapter 30 Lucy is sealed while Gyro is open', async () => {
    renderAt('/dossiers', { maxChapter: 30 })
    await screen.findByRole('heading', { name: 'The Dossiers', level: 1 })
    expect(screen.getByRole('heading', { name: 'Gyro Zeppeli' })).toBeInTheDocument()
    expect(screen.queryByText('Lucy Steel')).not.toBeInTheDocument()
  })

  it('a dossier hides later biography without naming its chapters', async () => {
    renderAt('/dossiers/gyro-zeppeli', { maxChapter: 21 })
    await screen.findByRole('heading', { name: 'Gyro Zeppeli', level: 1 })
    expect(screen.getByText(/pardon for Marco/)).toBeInTheDocument()
    expect(screen.queryByText(/Julius Caesar/)).not.toBeInTheDocument()
    expect(screen.queryByText(/killed by Valentine/)).not.toBeInTheDocument()
    expect(
      screen.getAllByText(/later entries sealed beyond your progress/i).length,
    ).toBeGreaterThan(0)
  })

  it('stage results stay sealed until the stage ends', async () => {
    renderAt('/race/2nd-stage', { maxChapter: 20 })
    await screen.findByRole('heading', { name: '2nd Stage' })
    expect(screen.queryByRole('link', { name: 'Diego Brando' })).not.toBeInTheDocument()
    expect(screen.getByTitle(/Sealed until chapter 28/)).toBeInTheDocument()
  })
})

describe('navigation and linked records', () => {
  it('renders every top-level route', async () => {
    for (const [path, heading] of [
      ['/', /Steel/],
      ['/race', 'The Race'],
      ['/dossiers', 'The Dossiers'],
      ['/spin', 'The Spin'],
      ['/about', 'About the archive'],
    ] as const) {
      renderAt(path, { enabled: false })
      expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument()
      cleanup()
    }
  })

  it('opens experiment pages by slug', async () => {
    renderAt('/spin/spiral-geometry', { enabled: false })
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Spiral Geometry' }),
    ).toBeInTheDocument()
    expect(screen.getByText('r = 0 + 1θ')).toBeInTheDocument()
  })

  it('shows a not-found record for unknown slugs', async () => {
    renderAt('/dossiers/dio-brando', { enabled: false })
    expect(await screen.findByRole('heading', { name: 'Not in the archive' })).toBeInTheDocument()
  })

  it('a stage links to dossiers, and a dossier back to its stages', async () => {
    const router = renderAt('/race/2nd-stage', { enabled: false })
    await screen.findByRole('heading', { name: '2nd Stage' })
    await userEvent.click(screen.getAllByRole('link', { name: /Diego Brando/ })[0]!)
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Diego Brando' }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/dossiers/diego-brando')
    await userEvent.click(
      screen.getByRole('link', { name: /Santa Maria Novella Church to Monument Valley/ }),
    )
    expect(await screen.findByRole('heading', { name: '2nd Stage' })).toBeInTheDocument()
  })

  it('uses the printed map when WebGL is unavailable', async () => {
    renderAt('/race?map=modern', { enabled: false })
    expect(await screen.findByText(/has no WebGL/)).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /Printed map of the race route/ })).toBeInTheDocument()
  })
})
