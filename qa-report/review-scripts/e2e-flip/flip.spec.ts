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

test.describe('spoiler gates', () => {
  test('BUG-001: a dossier does not cite sources for sealed abilities', async ({ page }) => {
    await progress(page, 1)
    await page.goto('/dossiers/gyro-zeppeli')
    await expect(page.getByRole('heading', { level: 1, name: 'Gyro Zeppeli' })).toBeVisible()
    await expect(page.getByText(/Ball Breaker/)).toHaveCount(0)
  })

  test('BUG-003: the About page names nothing past chapter 0', async ({ page }) => {
    await progress(page, 0)
    await page.goto('/about')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.getByText(/Funny Valentine|Dirty Deeds|Lucy Steel/)).toHaveCount(0)
  })

  test('BUG-002: "selected stage only" keeps place gates', async ({ page }) => {
    await progress(page, 5)
    await page.addInitScript(() => localStorage.setItem('sbr:race:only-selected', 'true'))
    await page.goto('/race/1st-stage?place=trinity-church')
    await expect(page.getByText(/sealed/i).first()).toBeVisible()
    await expect(page.getByRole('heading', { name: /Trinity Church/i })).toHaveCount(0)
  })

  test('control: place gates hold with the mode off', async ({ page }) => {
    await progress(page, 5)
    await page.addInitScript(() => localStorage.setItem('sbr:race:only-selected', 'false'))
    await page.goto('/race/1st-stage?place=trinity-church')
    await expect(page.getByText(/sealed/i).first()).toBeVisible()
    await expect(page.getByRole('heading', { name: /Trinity Church/i })).toHaveCount(0)
  })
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

test('BUG-006: a missing static file answers 404, not the app shell', async ({ request }) => {
  const res = await request.get('/assets/models/steel-ball/missing.glb')
  expect(res.status()).toBe(404)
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
  await expect(page.locator('main')).not.toBeFocused()
})
