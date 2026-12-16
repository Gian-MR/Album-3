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
