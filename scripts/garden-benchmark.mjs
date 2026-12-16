import { chromium, webkit } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
const out = process.argv[2]
mkdirSync(out, { recursive: true })
const results = []
for (const [name, engine, width, height, dpr] of [
  ['desktop', webkit, 1280, 800, 1],
  ['phone', webkit, 390, 844, 2],
  ['software', chromium, 1280, 800, 1],
]) {
  const browser = await engine.launch(
    engine === chromium ? { args: ['--enable-unsafe-swiftshader'] } : {},
  )
  try {
    const page = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: dpr,
      reducedMotion: 'reduce',
    })
    page.on('pageerror', console.error)
    page.on('console', (m) => {
      if (m.type() === 'error') console.error(m.text())
    })
    await page.addInitScript(() => {
      const proto = WebGL2RenderingContext.prototype
      window.framesDrawn = []
      let frame
      for (const key of [
        'clear',
        'drawElements',
        'drawArrays',
        'drawElementsInstanced',
        'drawArraysInstanced',
      ]) {
        const original = proto[key]
        proto[key] = function (...args) {
          if (key === 'clear' && !this.getParameter(this.FRAMEBUFFER_BINDING)) {
            frame = { t: performance.now(), calls: 0, vertices: 0, width: this.drawingBufferWidth }
            window.framesDrawn.push(frame)
          } else if (frame && key !== 'clear') {
            frame.calls++
            frame.vertices +=
              (key.includes('Elements') ? args[1] : args[2]) *
              (key.includes('Instanced') ? args.at(-1) : 1)
          }
          return original.apply(this, args)
        }
      }
    })
    await page.goto(process.env.URL || 'http://localhost:5173')
    await page.waitForSelector('.viewer.ready')
    await page.locator('.brand').click({ clickCount: 3 })
    await page.waitForSelector('.garden .stage[aria-busy=false]')
    await page.waitForTimeout(600)
    await page.screenshot({ path: out + '/' + name + '.png' })
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.waitForTimeout(5500)
    await page.evaluate(() => (window.framesDrawn = []))
    await page.waitForTimeout(6000)
    const stats = await page.evaluate(() => {
      const fs = window.framesDrawn.filter((f) => f.calls > 3)
      const gaps = fs
        .slice(1)
        .map((f, i) => f.t - fs[i].t)
        .sort((a, b) => a - b)
      return {
        fps: (1000 * (fs.length - 1)) / (fs.at(-1).t - fs[0].t),
        p95: gaps[Math.floor(gaps.length * 0.95)],
        calls: fs.at(-1).calls,
        width: fs.at(-1).width,
        vertices: Math.round(fs.reduce((s, f) => s + f.vertices, 0) / fs.length),
      }
    })
    console.log(name, stats)
    results.push({ name, ...stats })
    writeFileSync(out + '/results.json', JSON.stringify(results, null, 2))
  } finally {
    await browser.close()
  }
}
