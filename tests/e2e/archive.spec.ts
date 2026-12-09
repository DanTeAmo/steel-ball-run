import { expect, test, type Page } from '@playwright/test'

const progress = (page: Page, chapter: number, enabled = true) =>
  page.addInitScript(
    ([c, e]) =>
      localStorage.setItem(
        'tca.spoilers.v1',
        JSON.stringify({ enabled: e, maxChapter: c, revealed: [], configured: true }),
      ),
    [chapter, enabled] as const,
  )

/** Collect console errors and uncaught exceptions; GPU driver chatter in headless is ignored. */
function watchErrors(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) errors.push(m.text())
  })
  return errors
}

test('deep links survive a reload and history works', async ({ page }) => {
  const errors = watchErrors(page)
  await progress(page, 95, false)
  await page.goto('/race/7th-stage')
  await expect(page.getByRole('heading', { name: '7th Stage' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: '7th Stage' })).toBeVisible()

  await page.goto('/dossiers/johnny-joestar')
  await expect(page.getByRole('heading', { level: 1, name: 'Johnny Joestar' })).toBeVisible()
  await page.goBack()
  await expect(page).toHaveURL(/\/race\/7th-stage$/)
  await page.goForward()
  await expect(page).toHaveURL(/\/dossiers\/johnny-joestar$/)
  expect(errors).toEqual([])
})

test('the race map loads and a stage can be selected', async ({ page }) => {
  const errors = watchErrors(page)
  await progress(page, 95, false)
  await page.goto('/race?map=modern')
  await expect(page.locator('.maplibregl-canvas')).toBeVisible()
  await expect(page.locator('.map-marker')).toHaveCount(14)
  await page.getByRole('link', { name: /Cañon City to Kansas City/ }).click()
  await expect(page).toHaveURL(/\/race\/4th-stage\?map=modern$/)
  await expect(page.getByRole('heading', { name: '4th Stage' })).toBeVisible()
  await page.getByRole('button', { name: /Close stage record/ }).click()
  await expect(page).toHaveURL(/\/race\?map=modern$/)
  expect(errors).toEqual([])
})

test('reading progress persists and seals later records', async ({ page }) => {
  await page.goto('/dossiers')
  // First visit: the prompt offers the settings on every viewport.
  await page.getByRole('button', { name: 'Set my chapter' }).click()
  const dialog = page.getByRole('dialog', { name: 'Reading progress' })
  await expect(dialog).toBeVisible()
  await dialog.getByRole('slider').fill('30')
  await page.keyboard.press('Escape')
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Gyro Zeppeli' })).toBeVisible()
  await expect(page.getByText('Lucy Steel')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Funny Valentine' })).toBeVisible()
  await expect(page.getByText('Dossier sealed until')).toHaveCount(1)
})

test('the golden ratio experiment animates and resets', async ({ page }) => {
  const errors = watchErrors(page)
  await page.goto('/spin/golden-ratio')
  await page.getByRole('button', { name: 'Fibonacci' }).click()
  await expect(
    page.getByText('8, 5, 3, 2, 1, 1').or(page.getByText(/1, 1, 2, 3, 5, 8, 13, 21, 34/)),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Animate construction' }).click()
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible()
  await page.getByRole('button', { name: 'Reset' }).click()
  await expect(page.getByRole('button', { name: 'Golden (φ)' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  expect(errors).toEqual([])
})

test('the rotation experiment reacts to its controls', async ({ page }) => {
  const errors = watchErrors(page)
  await page.goto('/spin/rotational-dynamics')
  await expect(page.locator('canvas')).toBeVisible()
  await page.getByRole('button', { name: 'x', exact: true }).click()
  await expect(page.getByRole('button', { name: 'x', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await page.getByRole('slider', { name: /Angular velocity/ }).fill('6')
  await expect(page.getByText('6.00 rad/s')).toBeVisible()
  await page.getByRole('button', { name: 'Pause' }).click()
  await expect(page.getByRole('button', { name: 'Resume' })).toBeVisible()
  expect(errors).toEqual([])
})

test('the spiral generator updates its formula live', async ({ page }) => {
  await page.goto('/spin/spiral-geometry')
  await page.getByRole('button', { name: 'Logarithmic' }).click()
  await expect(page.getByText('r = 1·e^(0.18θ)')).toBeVisible()
  await page.getByRole('button', { name: 'Golden' }).click()
  await expect(page.getByText(/φ\^\(2θ\/π\)/).first()).toBeVisible()
})

test('mobile menu navigates between sections', async ({ page, isMobile, viewport }) => {
  test.skip(!isMobile && (viewport?.width ?? 1440) > 1000, 'menu button is mobile only')
  await page.goto('/')
  await page.getByRole('button', { name: 'Open menu' }).click()
  await page
    .getByRole('navigation', { name: 'Primary mobile' })
    .getByRole('link', { name: /The Spin/ })
    .click()
  await expect(page).toHaveURL(/\/spin$/)
  await expect(page.getByRole('button', { name: 'Open menu' })).toBeVisible()
})

test('the 1890 map shows moment cards and opens their articles', async ({
  page,
  isMobile,
  viewport,
}) => {
  test.skip(isMobile || (viewport?.width ?? 1440) < 1000, 'hover cards are a desktop interaction')
  const errors = watchErrors(page)
  await progress(page, 95, false)
  await page.goto('/race')
  const star = page.getByRole('button', { name: /^Gettysburg junkyard|The Gettysburg junkyard/ })
  await expect(star).toBeVisible()
  await star.hover()
  const card = page.getByRole('link', { name: /The Gettysburg junkyard/ })
  await expect(card).toBeVisible()
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/card.png` })
  await card.click()
  await expect(page).toHaveURL(/\/race\/moments\/gettysburg-junkyard$/)
  await expect(
    page.getByRole('heading', { level: 1, name: 'The Gettysburg junkyard' }),
  ).toBeVisible()
  if (process.env.SHOTS)
    await page.screenshot({ path: `${process.env.SHOTS}/article.png`, fullPage: true })
  expect(errors).toEqual([])
})

test('moments beyond the reading progress stay off the map', async ({ page }) => {
  await progress(page, 30)
  await page.goto('/race')
  await expect(page.getByRole('button', { name: /Dinosaurs in the Rockies/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /Gettysburg/ })).toHaveCount(0)
  await page.goto('/race/moments/gettysburg-junkyard')
  await expect(page.getByRole('heading', { name: 'Sealed moment' })).toBeVisible()
})
