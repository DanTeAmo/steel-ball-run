import { expect, test, type Page } from '@playwright/test'

// QA audit 2026-12-09 regression tests. Each `test.fail` reproduces a confirmed defect
// (see qa-report/BUGS.md); it starts passing — and therefore "fails" — once the bug is fixed,
// at which point the `.fail` marker should be removed.

const progress = (page: Page, chapter: number, enabled = true, revealed: string[] = []) =>
  page.addInitScript(
    ([c, e, r]) =>
      localStorage.setItem(
        'tca.spoilers.v1',
        JSON.stringify({ enabled: e, maxChapter: c, revealed: r, configured: true }),
      ),
    [chapter, enabled, revealed] as const,
  )

// Preconditions get a long timeout so that, on a slow machine, an expected-fail test fails on
// its leak assertion and not on page setup (a setup timeout would hide a fixed bug).
const SETUP = { timeout: 20_000 }

test.describe('spoiler gates', () => {
  for (const [slug, name, ch, leak] of [
    ['gyro-zeppeli', 'Gyro Zeppeli', 1, /Ball Breaker/],
    ['johnny-joestar', 'Johnny Joestar', 10, /JoJo Wiki: Tusk/],
    ['diego-brando', 'Diego Brando', 10, /Scary Monsters/],
  ] as const) {
    test(`BUG-001: ${name}'s sources name no sealed ability at ch. ${ch}`, async ({ page }) => {
      await progress(page, ch)
      await page.goto(`/dossiers/${slug}`)
      await expect(page.getByRole('heading', { level: 1, name })).toBeVisible(SETUP)
      await expect(page.getByText(leak)).toHaveCount(0)
    })
  }

  test('BUG-001 control: with spoilers off, the dossier still cites every ability', async ({
    page,
  }) => {
    await progress(page, 95, false)
    await page.goto('/dossiers/gyro-zeppeli')
    await expect(page.getByRole('heading', { level: 1, name: 'Gyro Zeppeli' })).toBeVisible(SETUP)
    await expect(page.getByRole('link', { name: 'JoJo Wiki: Ball Breaker' })).toBeVisible()
  })

  test('BUG-025: a visible relationship text does not describe later events', async ({ page }) => {
    await progress(page, 55)
    await page.goto('/dossiers/lucy-steel')
    await expect(page.getByRole('heading', { level: 1, name: 'Lucy Steel' })).toBeVisible(SETUP)
    await expect(page.getByText(/Love Train/)).toHaveCount(0)
  })

  test('BUG-003: the About page names nothing past chapter 0', async ({ page }) => {
    await progress(page, 0)
    await page.goto('/about')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible(SETUP)
    await expect(page.getByText(/Funny Valentine|Dirty Deeds|Lucy Steel/)).toHaveCount(0)
  })

  // Gettysburg is gated at ch. 56 and lies on no stage route.
  for (const only of [true, false]) {
    const t = test
    t(
      `BUG-002${only ? '' : ' control'}: a gated place stays sealed (selected stage only: ${only})`,
      async ({ page }) => {
        await progress(page, 5)
        await page.addInitScript(
          (o) => localStorage.setItem('sbr:race:only-selected', String(o)),
          only,
        )
        await page.goto('/race/1st-stage?place=gettysburg')
        await expect(page.getByRole('heading', { level: 1, name: 'The Race' })).toBeVisible(SETUP)
        await expect(page.getByRole('heading', { name: /Gettysburg/i })).toHaveCount(0)
      },
    )
  }
})

test('BUG-004: raising Iterations above 8 draws the extra squares', async ({ page }) => {
  await page.goto('/spin/golden-ratio')
  const slider = page.getByRole('slider', { name: /Iteration/i })
  const rects = page.locator('main svg rect')
  await slider.fill('8')
  const at8 = await rects.count()
  await slider.fill((await slider.getAttribute('max')) ?? '12')
  await expect.poll(() => rects.count()).toBeGreaterThan(at8)
})

test('BUG-005: controls set while the 3D chunk loads reach the scene', async ({ page }) => {
  // Delay the Three.js scene chunk so the user acts before it exists.
  await page.route(/RotationScene-.*\.js$/, async (route) => {
    await new Promise((r) => setTimeout(r, 3000))
    await route.continue()
  })
  await page.goto('/spin/rotational-dynamics')
  await page.getByRole('button', { name: 'Pause' }).click()
  await expect(page.getByRole('button', { name: 'Resume' })).toBeVisible()
  // Wait until the scene exists and the model has loaded (the status line disappears).
  await expect(page.getByText(/loading the steel ball/)).toHaveCount(0, { timeout: 45_000 })
  // UI says paused: the marked point's swept angle must stay still.
  const angle = page.getByText(/^-?\d+\.\d rad$/).first()
  const a = await angle.innerText()
  await page.waitForTimeout(1500)
  await expect(angle).toHaveText(a)
})

test('BUG-007: with reduced motion the ball does not spin by itself', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce' })
  const page = await ctx.newPage()
  await page.goto('/spin/rotational-dynamics')
  await expect(page.getByRole('button', { name: 'Resume' })).toBeVisible(SETUP)
  await expect(page.getByText(/loading the steel ball/)).toHaveCount(0, { timeout: 45_000 })
  const angle = page.getByText(/^-?\d+\.\d rad$/).first()
  const a = await angle.innerText()
  await page.waitForTimeout(1500)
  await expect(angle).toHaveText(a)
  await ctx.close()
})

// Checks the local preview server, which mirrors vercel.json (vite.config.ts staticNotFound).
// The Vercel rules themselves need checking on a Vercel preview URL.
test('BUG-006: a missing static file answers 404, not the app shell', async ({ request }) => {
  const res = await request.get('/assets/models/steel-ball/missing.glb')
  expect(res.status()).toBe(404)
})

test('BUG-006 control: deep links and real static files still load', async ({ request }) => {
  expect((await request.get('/race/7th-stage')).status()).toBe(200)
  expect((await request.get('/dossiers/lucy-steel')).status()).toBe(200)
  expect((await request.get('/assets/models/steel-ball/steel-ball.glb')).status()).toBe(200)
  const html = await (await request.get('/')).text()
  const chunk = html.match(/\/static\/[\w.-]+\.js/)?.[0]
  expect(chunk).toBeTruthy()
  expect((await request.get(chunk!)).status()).toBe(200)
})

test('BUG-010: keyboard focus stays in the stage list after picking a stage', async ({
  page,
  viewport,
}) => {
  test.skip((viewport?.width ?? 1440) < 1000, 'desktop layout')
  await progress(page, 95, false)
  await page.goto('/race')
  const link = page.getByRole('link', { name: /Cañon City to Kansas City/ }).first()
  await link.focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/race\/4th-stage$/)
  await page.waitForTimeout(500) // let the layout's focus effect run
  // Focus should stay on the chosen stage link or move into the opened stage record,
  // never back to <main> or <body>.
  const where = await page.evaluate(() => {
    const a = document.activeElement
    return {
      tag: a?.tagName,
      href: a?.getAttribute('href') ?? '',
      inPanel: !!a?.closest('[aria-label*="Stage" i], [aria-labelledby]'),
    }
  })
  expect(where.tag === 'A' ? where.href : where.inPanel ? 'panel' : where.tag).toMatch(
    /4th-stage|panel/,
  )
})
