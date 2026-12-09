import { expect, test, type CDPSession, type Page } from '@playwright/test'

// The Race on a touch phone: gestures, the stage record under the map, prev/next, the whole
// route and spoilers. Runs once, in the phone project, with touch and a coarse pointer.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
test.skip(({ viewport }) => (viewport?.width ?? 0) > 1000, 'phone-only scenario')

const progress = (page: Page, chapter: number) =>
  page.addInitScript(
    (c) =>
      localStorage.setItem(
        'tca.spoilers.v1',
        JSON.stringify({ enabled: true, maxChapter: c, revealed: [], configured: true }),
      ),
    chapter,
  )

const mapRegion = (page: Page) => page.getByRole('region', { name: /1890 map of the race route/ })
const sheetStyle = (page: Page) => mapRegion(page).locator('[data-sheet]').getAttribute('style')

async function swipeUp(cdp: CDPSession, x: number, y: number, dy: number) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] })
  for (let i = 1; i <= 12; i++)
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x, y: y - (dy * i) / 12, id: 1 }],
    })
  // The moves above arrive at once, a speed no finger reaches: lifting right away would leave
  // Chromium a fling that eats the next tap (as "stop scrolling") even after the page has
  // stopped. Holding the finger still first ends the swipe without a fling.
  await new Promise((r) => setTimeout(r, 300))
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}

test('one finger on the map scrolls the page; "Move map" hands it to the map', async ({ page }) => {
  await progress(page, 95)
  await page.goto('/race')
  const map = mapRegion(page)
  await expect(map).toHaveAttribute('data-gestures', 'two-finger')
  const box = (await map.boundingBox())!
  const before = await sheetStyle(page)
  const cdp = await page.context().newCDPSession(page)
  await swipeUp(cdp, box.x + box.width / 2, Math.min(800, box.y + box.height * 0.6), 240)
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(50)
  expect(await sheetStyle(page)).toBe(before)

  // Wait for the fling to stop: a tap during it only stops the scroll.
  let last = -1
  await expect
    .poll(async () => {
      const y = await page.evaluate(() => scrollY)
      const still = y === last
      last = y
      return still
    })
    .toBe(true)
  await page.getByRole('button', { name: 'Move map' }).tap()
  await expect(map).toHaveAttribute('data-gestures', 'map')
  await page.getByRole('button', { name: 'Done' }).tap()
  await expect(map).toHaveAttribute('data-gestures', 'two-finger')
})

test('stage badges do not overlap at the overview and stay inside the map', async ({ page }) => {
  await progress(page, 95)
  await page.goto('/race')
  await page.evaluate(() => document.fonts.ready)
  const map = (await mapRegion(page).boundingBox())!
  const boxes = await page
    .locator('[data-stage]')
    .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON() as DOMRect))
  expect(boxes).toHaveLength(9)
  for (const [i, a] of boxes.entries()) {
    expect(a.x).toBeGreaterThanOrEqual(map.x - 1)
    expect(a.x + a.width).toBeLessThanOrEqual(map.x + map.width + 1)
    for (const b of boxes.slice(i + 1))
      expect(Math.abs(a.x - b.x) >= 28 || Math.abs(a.y - b.y) >= 28).toBe(true)
  }
})

test('a tapped stage opens under the map; prev/next, whole route and close work', async ({
  page,
}) => {
  await progress(page, 95)
  await page.goto('/race')
  await page.evaluate(() => document.fonts.ready)
  await mapRegion(page)
    .getByRole('button', { name: /^Stage 4:/ })
    .tap()
  await expect(page).toHaveURL(/\/race\/4th-stage$/)
  await expect(page.locator('[data-route="stage-4"][data-selected]')).toHaveCount(1)
  const record = page.getByRole('navigation', { name: 'Stage record' })
  // The record bar sits right under the map, on screen with the selected badge.
  await expect(record).toBeInViewport()
  await expect(mapRegion(page).locator('[data-stage][aria-pressed="true"]')).toBeInViewport()

  await record.getByRole('link', { name: /^Next stage: 5/ }).tap()
  await expect(page).toHaveURL(/\/race\/5th-stage$/)
  await expect(page.getByRole('heading', { name: '5th Stage' })).toBeVisible()
  await page.goBack()
  await expect(page).toHaveURL(/\/race\/4th-stage$/)
  await page.goForward()
  await expect(page).toHaveURL(/\/race\/5th-stage$/)

  await page.getByRole('button', { name: 'Whole route' }).tap()
  await expect(page.getByRole('button', { name: 'Whole route' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await record.getByRole('button', { name: 'Close stage record' }).tap()
  await expect(page).toHaveURL(/\/race$/)
})

test('first and last readable stages; a sealed stage link stays sealed', async ({ page }) => {
  await progress(page, 30)
  await page.goto('/race/1st-stage')
  const record = page.getByRole('navigation', { name: 'Stage record' })
  await expect(record.getByRole('link', { name: /^Previous stage/ })).toHaveCount(0)
  await page.goto('/race/3rd-stage')
  // Stage 4 starts after chapter 30: no "next" link names it.
  await expect(record.getByRole('link', { name: /^Next stage/ })).toHaveCount(0)

  await page.goto('/race/6th-stage')
  await expect(page).toHaveTitle(/^Stage 6 — The Race/)
  await expect(page.getByText('Sealed until').first()).toBeVisible()
  await expect(mapRegion(page).locator('[data-stage][aria-pressed="true"]')).toHaveCount(0)
  await expect(page.getByText(/Chicago|Mackinaw/)).toHaveCount(0)
})

test('the selection survives a rotation', async ({ page }) => {
  await progress(page, 95)
  await page.goto('/race/6th-stage')
  await page.setViewportSize({ width: 844, height: 390 })
  const badge = mapRegion(page).locator('[data-stage][aria-pressed="true"]')
  await expect(badge).toHaveAttribute('aria-label', /^Stage 6:/)
  const map = (await mapRegion(page).boundingBox())!
  await expect
    .poll(async () => {
      const b = (await badge.boundingBox())!
      return b.x >= map.x && b.x + b.width <= map.x + map.width
    })
    .toBe(true)
})
