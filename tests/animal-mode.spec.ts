import { test, expect } from '@playwright/test'
for (const mobile of [false, true]) {
  test.describe(mobile ? 'Touch' : 'Mouse', () => {
    test.use({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1200, height: 790 },
      hasTouch: mobile,
      isMobile: mobile,
      reducedMotion: 'reduce',
    })
    test('Keepsake toggles visitors without navigating', async ({ page, browserName }) => {
      const errors: string[] = []
      page.on('pageerror', (e) => errors.push(e.message))
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text())
      })
      const timedTouch = mobile && browserName === 'chromium'
      if (timedTouch) await page.clock.install()
      await page.goto('/')
      const brand = page.getByRole('button', { name: 'Return to cover', exact: true })
      const stage = page.locator('.stage')
      const toggle = async () => {
        if (mobile) {
          const box = await brand.boundingBox()
          if (!box) throw new Error('Missing Keepsake button')
          // Software WebGL can delay each Playwright round trip by over 750 ms.
          // Keep the two actual taps 120 ms apart on the browser clock.
          if (timedTouch)
            await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 1000))
          await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
          if (timedTouch) await page.clock.runFor(120)
          await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
          if (timedTouch) await page.clock.resume()
        } else await brand.dblclick()
      }
      await expect(brand).toHaveAttribute('aria-pressed', 'false')
      await page.getByLabel('Open album', { exact: true }).click()
      await expect(stage).toHaveAttribute('data-page', '1')
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      await toggle()
      await expect(brand).toHaveAttribute('aria-pressed', 'true')
      await expect(page.locator('.viewer')).toHaveClass(/quiet/)
      await expect(stage).toHaveAttribute('data-page', '1')
      await expect(page.locator('.viewer')).not.toHaveClass(/moving/)
      await page.screenshot({ path: test.info().outputPath('visitors.png') })
      if (mobile) await page.touchscreen.tap(5, 5)
      else await page.mouse.move(5, 5)
      await expect(page.locator('.viewer')).not.toHaveClass(/quiet/)
      await toggle()
      await expect(brand).toHaveAttribute('aria-pressed', 'false')
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await brand.click()
      await expect(stage).toHaveAttribute('data-page', '0')
      await toggle()
      await expect(brand).toHaveAttribute('aria-pressed', 'true')
      await page.reload()
      await expect(brand).toHaveAttribute('aria-pressed', 'false')
      expect(errors).toEqual([])
    })
  })
}
