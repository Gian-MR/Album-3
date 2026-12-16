import { expect, it } from 'vitest'
import { butterfly, cat, coats, wings, type Coat, type Wing } from '../src/animals/shapes'
import { createAlbum } from '../src/album/model'
import { publication } from '../src/editor/export'

it('builds paired filaments and complete articulated parts for each animal', () => {
  for (const coat of Object.keys(coats) as Coat[]) check(cat(coat), [-1, 0, 1, 2, 3, 4, 5, 6])
  for (const wing of Object.keys(wings) as Wing[]) check(butterfly(wing), [-1, 0, 1])
  function check({ dots, lines }: ReturnType<typeof cat>, parts: number[]) {
    expect(dots.length % 8).toBe(0)
    expect(lines.length % 16).toBe(0)
    expect(dots.every(Number.isFinite) && lines.every(Number.isFinite)).toBe(true)
    const found = new Set<number>()
    for (let i = 3; i < dots.length; i += 8) found.add(dots[i])
    expect(found).toEqual(new Set(parts))
    expect(lines.every((v, i) => i % 16 !== 3 || v === lines[i + 8])).toBe(true)
  }
})
it('keeps the animal choices in read-only exports and accepts older drafts', () => {
  const album = createAlbum()
  expect(publication(album).snapshot.animals).toBeUndefined()
  album.animals = { cat: 'white', butterfly: 'none' }
  expect(publication(album).snapshot.animals).toEqual(album.animals)
})

import { advanceWalk, newWalk } from '../src/animals/chase'

it('alternates crossings, pounces at the butterfly and lands before leaving', () => {
  for (const [w, h] of [
    [390, 844],
    [1200, 790],
  ]) {
    const walk = newWalk()
    const frame = (active = true) => advanceWalk(walk, w, h, 1 / 60, active, false, true)
    for (let lap = 0; lap < 3; lap++) {
      let apex = frame()
      for (let n = 0; n < 2400 && walk.lap === lap; n++) {
        const pose = frame()
        if (pose.jump > apex.jump) apex = pose
      }
      expect(apex.jump).toBeGreaterThan(0.99)
      expect(apex.lure).toBeGreaterThan(0.99)
      expect(apex.facing).toEqual(lap % 2 === 0 ? 1 : -1)
      expect(apex.x).toBeGreaterThan(0)
      expect(apex.x).toBeLessThan(w)
      expect(walk.lap).toBe(lap + 1)
    }
  }
})
it('finishes an existing leap but never starts a chase while leaving or without butterflies', () => {
  for (const end of [1, 4.3]) {
    const walk = newWalk()
    for (let i = 0; i < end * 60; i++) advanceWalk(walk, 1100, 760, 1 / 60, true, false, true)
    const exits = Array.from({ length: 330 }, () =>
      advanceWalk(walk, 1100, 760, 1 / 60, false, false, true),
    )
    if (end === 1) expect(exits.every((p) => p.jump === 0)).toBe(true)
    else expect(exits[0].jump).toBeGreaterThan(0.9)
    expect(exits[90].jump).toBe(0)
    expect(exits.at(-1)?.visible).toBe(false)
  }
  const solo = newWalk()
  for (let i = 0; i < 420; i++)
    expect(advanceWalk(solo, 390, 844, 1 / 60, true, false, false).jump).toBe(0)
})
