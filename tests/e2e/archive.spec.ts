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
  // The canvas waits for the Three.js chunk: give it time on a loaded machine.
  await expect(page.locator('canvas')).toBeVisible({ timeout: 20_000 })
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

test('dragging turns the steel ball itself', async ({ page }) => {
  const errors = watchErrors(page)
  await page.goto('/spin/rotational-dynamics')
  const canvas = page.locator('canvas')
  await expect(canvas).toBeVisible({ timeout: 20_000 })
  await page.getByRole('button', { name: 'Pause' }).click()
  const reading = page.getByText(/^\d\.\d{3} R$/)
  const before = await reading.innerText()
  await canvas.scrollIntoViewIfNeeded()
  const box = (await canvas.boundingBox())!
  const cx = box.x + box.width / 2
  const cy = box.y + box.height / 2
  await page.mouse.move(cx, cy)
  await page.mouse.down()
  await page.mouse.move(cx, cy - box.height * 0.3, { steps: 10 })
  await page.mouse.up()
  // Paused, so only the hand can have moved the marked point relative to the axis.
  await expect(reading).not.toHaveText(before)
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
  await page.evaluate(() => document.fonts.ready)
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

test('the 1890 map zooms with a two-finger pinch', async ({ page, viewport }) => {
  test.skip((viewport?.width ?? 1440) > 1000, 'touch gesture checked on the phone layout')
  await progress(page, 95, false)
  await page.goto('/race')
  const map = page.getByRole('region', { name: /1890 map of the race route/ })
  await expect(map).toBeVisible()
  const sheet = map.locator('[data-sheet]')
  const scale = async () =>
    Number((await sheet.getAttribute('style'))?.match(/scale\(([\d.e-]+)\)/)?.[1])
  const before = await scale()

  const box = (await map.boundingBox())!
  const cx = box.x + box.width / 2
  const cy = box.y + box.height / 2
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 })
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', gap: number) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints:
        type === 'touchEnd'
          ? []
          : [
              { x: cx - gap, y: cy, id: 0 },
              { x: cx + gap, y: cy, id: 1 },
            ],
    })
  await touch('touchStart', 30)
  for (let g = 40; g <= 120; g += 10) await touch('touchMove', g)
  await touch('touchEnd', 0)

  // Fingers moved from 60 px apart to 240 px: the sheet should be roughly four times larger.
  await expect.poll(scale).toBeGreaterThan(before * 3)
})

test('a revealed stage shows sealed stars, a stage badge and a progress prompt', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'tca.spoilers.v1',
      JSON.stringify({
        enabled: true,
        maxChapter: 0,
        revealed: ['stage:stage-7'],
        configured: true,
      }),
    ),
  )
  await page.goto('/race')
  const map = page.getByRole('region', { name: /1890 map of the race route/ })
  // The stage's moments are drawn, but sealed: no title anywhere on the page.
  const sealed = map.getByRole('button', { name: /Sealed moment on stage 7/ }).first()
  await expect(sealed).toBeVisible()
  // Late web fonts change the header height and shift the map; wait so clicks land where aimed.
  await page.evaluate(() => document.fonts.ready)
  await expect(page.getByRole('button', { name: /Gettysburg/ })).toHaveCount(0)
  await expect(page.getByText('The Gettysburg junkyard')).toHaveCount(0)
  // With nothing read, the scrubber is replaced by the progress setting.
  await expect(page.getByRole('button', { name: 'Set my chapter' }).last()).toBeVisible()
  await expect(page.getByRole('slider')).toHaveCount(0)

  // Revealing one moment from its sealed card turns it into a normal star.
  await sealed.click()
  await page.getByRole('button', { name: 'Reveal this moment' }).first().click()
  await expect(map.getByRole('button', { name: /chapter \d+/ }).first()).toBeVisible()

  // The stage badge on the line opens the stage.
  await map.getByRole('button', { name: /^Stage 7:/ }).click()
  await expect(page).toHaveURL(/\/race\/7th-stage$/)
})
