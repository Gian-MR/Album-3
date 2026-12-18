import { test, expect } from '@playwright/test'

for (const touch of [false, true]) {
  test.describe(touch ? 'Garden touch' : 'Garden mouse', () => {
    test.use({
      hasTouch: touch,
      viewport: touch ? { width: 390, height: 844 } : { width: 1200, height: 790 },
      reducedMotion: 'reduce',
    })
    test('triple activation preserves page, zoom and visitors', async ({ page }) => {
      const errors: string[] = []
      page.on('pageerror', (e) => errors.push(e.message))
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text())
      })
      await page.goto('/')
      const stage = page.locator('.stage'),
        brand = page.locator('.brand')
      await page.getByRole('button', { name: 'Open album' }).click()
      await expect(stage).toHaveAttribute('data-page', '1')
      if (touch) await stage.dblclick({ position: { x: 30, y: 150 } })
      else await page.getByLabel('Zoom in').click()
      await expect(stage).toHaveClass(/magnified/)
      await brand.dblclick()
      await expect(brand).toHaveAttribute('aria-pressed', 'true')
      async function triple() {
        if (!touch) return brand.click({ clickCount: 3 })
        const box = (await brand.boundingBox())!
        for (let i = 0; i < 3; i++) await page.touchscreen.tap(box.x + 20, box.y + 10)
      }
      await triple()
      await expect(stage).toHaveAttribute('aria-label', 'Secret garden')
      await expect(page.locator('.reader-bottom')).toBeHidden()
      await expect(brand).toBeVisible()
      await page.keyboard.press('End')
      await page.keyboard.press('-')
      await stage.click({ position: { x: 190, y: 480 } })
      await expect(stage).toHaveAttribute('aria-busy', 'false')
      await brand.click()
      await expect(brand).toHaveAttribute('aria-pressed', 'true')
      await expect(brand).toContainText('Golden Hour')
      await brand.click()
      await expect(brand).toContainText('Honeylight')
      await brand.click()
      await expect(brand).toHaveAttribute('aria-pressed', 'false')
      await page.screenshot({ path: test.info().outputPath('garden.png') })
      await triple()
      await expect(stage).toHaveAttribute('aria-label', 'Album')
      await expect(stage).toHaveClass(/magnified/)
      await expect(brand).toHaveAttribute('aria-pressed', 'true')
      await expect(stage).toHaveAttribute('data-page', '1')
      await triple()
      await expect(stage).toHaveAttribute('aria-label', 'Secret garden')
      await page.keyboard.press('Escape')
      await expect(page.locator('.reader-bottom')).toBeVisible()
      await expect(stage).toHaveClass(/magnified/)
      await expect(stage).toHaveAttribute('data-page', '1')
      expect(errors).toEqual([])
    })
  })
}
test('the static garden replaces the flat book and returns to the cover', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      ...args: Parameters<typeof original>
    ) {
      return String(args[0]) === 'webgl2' ? null : original.apply(this, args)
    } as typeof original
  })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.locator('.flat-book')).toBeVisible()
  await page.locator('.brand').click({ clickCount: 3 })
  await expect(page.locator('.stage>canvas')).toBeVisible()
  await expect
    .poll(() => page.locator('.stage>canvas').evaluate((el) => (el as HTMLCanvasElement).width))
    .toBeGreaterThan(300)
  await page.keyboard.press('Escape')
  await expect(page.locator('.flat-book canvas')).toBeVisible()
})

test('animated garden pauses when hidden and restores album resolution', async ({ browser }) => {
  const page = await browser.newPage({
    viewport: { width: 640, height: 640 },
    deviceScaleFactor: 2,
    reducedMotion: 'reduce',
  })
  try {
    await page.goto('/')
    await page.waitForSelector('.viewer.ready')
    const canvas = page.locator('.stage canvas').first()
    const width = () => canvas.evaluate((c) => (c as HTMLCanvasElement).width)
    const original = await width()
    await page.locator('.brand').click({ clickCount: 3 })
    await page.waitForSelector('.garden .stage[aria-busy=false]')
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await expect.poll(width).toBeLessThan(original)
    const count = await canvas.evaluateHandle((el) => {
      const gl = (el as HTMLCanvasElement).getContext('webgl2')!
      const frames = { n: 0 }
      const clear = gl.clear.bind(gl)
      gl.clear = (mask) => {
        frames.n++
        clear(mask)
      }
      return frames
    })
    const draws = () => count.evaluate((f) => f.n)
    await expect.poll(draws).toBeGreaterThan(4)
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: true })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await page.waitForTimeout(350)
    const paused = await draws()
    await page.waitForTimeout(300)
    expect(await draws()).toBe(paused)
    await page.evaluate(() => {
      Reflect.deleteProperty(document, 'hidden')
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await expect.poll(draws).toBeGreaterThan(paused + 3)
    await page.keyboard.press('Escape')
    await page.waitForSelector('.viewer:not(.garden) .stage[aria-busy=false]')
    await expect.poll(width).toBe(original)
  } finally {
    await page.close()
  }
})
