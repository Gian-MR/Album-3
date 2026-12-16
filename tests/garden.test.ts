import { it, expect } from 'vitest'
import { models } from '../src/garden/models'
import { layout } from '../src/garden/life'

it('draws complete paired filaments on each new animal', () => {
  for (const model of [models.honey, models.patch, models.rabbit, models.bee, models.bird]) {
    const { lines, dots } = model()
    expect(dots.length % 8).toBe(0)
    expect(lines.length % 16).toBe(0)
    expect(lines.every(Number.isFinite) && dots.every(Number.isFinite)).toBe(true)
  }
})
it('supports animal and clearing taps, flight, rest, and smaller populations', () => {
  const garden = layout(1280, 800),
    phone = layout(390, 844)
  expect(phone.animals.length).toBeLessThan(garden.animals.length)
  for (const scene of [garden, phone]) {
    const cat = scene.animals[0]
    scene.tap(cat.x, cat.y - cat.s, 0)
    expect(cat.reaction).toBeGreaterThan(0)
    scene.tap(cat.x * 1.4, cat.y * 0.84, 0)
    expect(scene.animals.filter((a) => a.goal)).toHaveLength(2)
    for (let frame = 1; frame < 3200; frame++) {
      scene.advance(frame / 30, 1 / 30)
      if (!scene.animals.every((a) => Number.isFinite(a.x + a.y + a.phase))) throw Error('invalid pose')
    }
    expect(scene.animals.some((a) => a.goal)).toBe(false)
  }
})

it('keeps bees and butterflies gliding even when switching targets', () => {
  const scene = layout(1280, 800)
  const insects = scene.animals.filter((a) => !a.land && a.model !== 'bird')
  const dt = 1 / 30
  const peaks = { bee: 0, butterfly: 0 }
  for (let frame = 1; frame <= 1500; frame++) {
    const before = insects.map((a) => [a.x, a.y])
    scene.advance(frame * dt, dt)
    insects.forEach((a, i) => {
      const kind = a.model === 'bee' ? 'bee' : 'butterfly'
      const distance = Math.hypot(a.x - before[i][0], a.y - before[i][1])
      peaks[kind] = Math.max(peaks[kind], distance / dt / Math.hypot(1280, 800))
    })
  }
  expect(peaks.bee).toBeLessThanOrEqual(0.151)
  expect(peaks.butterfly).toBeLessThanOrEqual(0.111)
  expect(Math.min(peaks.bee, peaks.butterfly)).toBeGreaterThan(0)
})

it('keeps cats and dogs facing their stride through turns and close encounters', () => {
  for (const [w, h] of [
    [1280, 800],
    [390, 844],
  ]) {
    const scene = layout(w, h)
    const walkers = scene.animals.filter((a) => a.land && a.model !== 'rabbit')
    const dt = 1 / 60
    const peak = { cat: 0, dog: 0 }
    let backwards = 0
    for (let frame = 1; frame <= 5400; frame++) {
      if (frame === 1800 || frame === 2100)
        scene.tap(w * (frame === 1800 ? 0.25 : 0.75), h * 0.7, frame * dt)
      const before = walkers.map((a) => a.x)
      scene.advance(frame * dt, dt)
      walkers.forEach((a, i) => {
        const dx = a.x - before[i]
        if (dx * a.facing < 0) backwards++
        const kind = a.dog ? 'dog' : 'cat'
        if (frame < 1800) peak[kind] = Math.max(peak[kind], Math.abs(dx) / dt / a.s)
      })
    }
    expect(backwards).toBe(0)
    expect(peak.cat).toBeGreaterThan(0.6)
    expect(peak.dog).toBeGreaterThan(0.6)
  }
})
