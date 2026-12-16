import { describe, it, expect } from 'vitest'
import {
  createAlbum,
  createPage,
  layout,
  frame,
  matchMemories,
  memories,
  duplicatePage,
  hitTest,
  lettering,
  usedSources,
} from '../src/album/model'
describe('album document', () => {
  it('changes the layout of a page without dropping existing photos or notes', () => {
    let p = createPage('grid')
    p.items.forEach((item, i) => {
      if (item.kind === 'photo') item.asset = { src: 'image' + i, preview: 'thumb' + i, kind: 'image' }
    })
    const a = createAlbum()
    a.pages = [p]
    const before = usedSources(a)
    a.pages = [layout(p, 'story')]
    expect(usedSources(a)).toEqual(before)
    expect(memories(a)).toHaveLength(4)
    expect(p.items).toHaveLength(4)
  })
  it('clones layers independently with new identities', () => {
    const page = createPage('story'),
      other = duplicatePage(page)
    expect(other.id).not.toBe(page.id)
    expect(other.items[0].id).not.toBe(page.items[0].id)
  })
  it('uses page metadata when a print has no details and combines filters', () => {
    const a = createAlbum()
    const p = a.pages[0]
    Object.assign(p, { date: '2026-06-26', place: 'Boquerón' })
    const f = frame(30, 90, 100, 90)
    f.asset = { src: 'a', preview: 'b', kind: 'video' }
    Object.assign(f, { title: 'A swim', people: ['Her', 'Him'] })
    p.items = [f]
    expect(
      matchMemories(memories(a), {
        search: 'boqueron',
        person: 'Her',
        from: '2026-06-26',
        to: '2026-06-26',
        kind: 'video',
      }),
    ).toHaveLength(1)
    expect(matchMemories(memories(a), { to: '2026-06-25' })).toHaveLength(0)
    expect(matchMemories(memories(a), { place: 'Rincón' })).toHaveLength(0)
  })
  it('hit-tests rotated pictures in front-to-back order', () => {
    const a = frame(0, 0, 100, 100),
      b = frame(0, 40, 100, 20, 90)
    expect(hitTest([a, b], 50, 15)).toBe(b)
    expect(hitTest([a, b], 10, 50)).toBe(a)
  })
  it('searches handwritten text and selects photos of the couple together', () => {
    const album = createAlbum()
    const page = createPage('pair')
    page.people = ['Him', 'Her']
    for (const item of page.items) {
      if (item.kind !== 'photo') continue
      item.asset = { src: 'photo', preview: 'thumb', kind: 'image' }
    }
    Object.assign(page.items[1], { people: ['Her'] })
    page.items.push(lettering('Días de\nverano'))
    album.pages = [page]
    const all = memories(album)
    expect(matchMemories(all, { search: 'dias de verano' })).toHaveLength(2)
    expect(matchMemories(all, { person: 'Both' })).toEqual([all[0]])
    expect(matchMemories(all, { person: 'Her' })).toEqual(all)
    expect(matchMemories(all, { person: 'Him' })).toEqual([all[0]])
  })
})

import { publication } from '../src/editor/export'
it('snapshots only used media and preserves user text and the draft', () => {
  const a = createAlbum()
  const p = createPage('grid')
  const f = frame(10, 10, 200, 200)
  f.asset = { kind: 'video', src: 'local:a.mp4', preview: 'local:b.webp' }
  f.notes = 'local:a.mp4'
  p.items.push(f)
  a.pages = [p, duplicatePage(p)]
  const { snapshot, paths } = publication(a)
  expect(snapshot.pages[0].items).toHaveLength(1)
  expect(paths.size).toEqual(2)
  expect(usedSources(snapshot)).toEqual(['media/1.mp4', 'media/2.webp'])
  expect(memories(snapshot)[0].notes).toBe(f.notes)
  expect(f.asset.src).toEqual('local:a.mp4')
  expect(p.items).toHaveLength(5)
})

import { insertMedia } from '../src/editor/insert'
import { generate } from '../src/flowers/generator'
import { flowers } from '../src/album/model'
it('places batch overflow on new pages, preserving order and unrelated pages', () => {
  const a = createAlbum(),
    tail = createPage('story')
  a.pages = [createPage('grid'), tail]
  const files = Array.from({ length: 9 }, (_, n) => ({
    title: String(n),
    asset: { src: String(n), preview: String(n), kind: 'image' as const },
  }))
  const batch = insertMedia(a, 0, files)
  expect(memories(batch.album).map((m) => m.title)).toEqual(files.map((f) => f.title))
  expect(batch.album.pages[3]).toBe(tail)
  expect(memories(a)).toHaveLength(0)
  const b = insertMedia(batch.album, 0, files)
  expect(b.selectedPage).toBe(1)
  expect(b.album.pages[1].items[0].id).toBe(b.selected)
})
it('builds finite point and paired filament buffers for every flower arrangement', () => {
  for (const key of Object.keys(flowers)) {
    if (key === 'none') continue
    const buffers = generate(key)
    expect(buffers[0].length).toBeGreaterThan(1100)
    for (const [i, buf] of buffers.entries()) {
      expect(buf.length % (i === 0 ? 11 : 22)).toBe(0)
      expect(buf.every(Number.isFinite)).toBe(true)
    }
  }
}, 15000)
