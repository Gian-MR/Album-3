import {
  createAlbum,
  createPage,
  frame,
  decoration as flower,
  lettering as type,
  type Photo,
  type Page,
} from './model'

import { registerSample } from './sources'
const photos = import.meta.glob('../assets/sample*.webp', { eager: true, import: 'default' }) as Record<
  string,
  string
>
for (const [path, url] of Object.entries(photos)) registerSample(path, url)
const captions = [
  ['You & me', 'We forgot to set the timer and somehow this was the best one.', 'Him,Her'],
  ['The long way home', 'That little strip of beach we had all to ourselves.', ''],
  ['Our shadows', 'You stopped every few steps to let the tide catch up.', 'Him,Her'],
  ['Calle Sol', 'I still think about that little blue car.', ''],
  ['Just one more', 'You looked back just as I pressed the shutter.', 'Her'],
  ['Coffee for two', 'One pastry to share turned into three.', ''],
  ['Last light', 'Five more minutes, we kept saying.', ''],
  ['Your song', 'That one chord you practiced all weekend.', 'Him'],
  ['Hand in hand', 'All the way to the water.', 'Him,Her'],
]
function print(i: number, ...args: Parameters<typeof frame>): Photo {
  const src = '../assets/sample' + i + '.webp'
  const [title, notes, people] = captions[i]
  return {
    ...frame(...args),
    asset: { src, preview: src, kind: 'image', sample: true },
    title,
    notes,
    people: people ? people.split(',') : [],
  }
}
function page(title: string, place: string, date: string, species: Page['flower']['species']): Page {
  const p = createPage('blank', title)
  p.flower.species = species
  return { ...p, place, date }
}
export function sampleAlbum() {
  const album = createAlbum()
  const c = album.cover
  c.flower.species = 'lily'
  c.flower.tint = '#d37b89'
  c.items = [
    type('Our Story', 98, 94, 647, 222, 155, 'Parisienne', -2, 'embossed', '#703329'),
    { ...print(0, 168, 341, 449, 506, -5, 'taped'), caption: false },
    flower('gypsophila', 431, 519, 277, 370, 20),
    flower('cosmos', 481, 617, 221, 313, 23),
    flower('tape', 443, 821, 154, 48, -13, '#c4986f'),
    type('S A N  J U A N     ·     2 0 2 5', 117, 921, 595, 74, 25, 'Typewriter', 0, 'bare', '#704b38'),
  ]
  const a = page('To the shore', 'Isla Verde', '2025-06-14', 'rose')
  a.items = [
    type('To the shore', 75, 46, 705, 141, 100, 'Parisienne', -3),
    print(0, 95, 231, 474, 563, -6, 'taped'),
    flower('gypsophila', 563, 187, 213, 314, 19),
    print(2, 491, 506, 316, 388, 8),
    type('I’d take the long way\nwith you every time.', 85, 836, 427, 166, 46, 'Caveat', -4, 'scrap'),
    flower('heart', 630, 917, 78, 69, 11),
  ]
  const b = page('A little lost', 'Old San Juan', '2025-06-15', 'lily')
  b.items = [
    print(3, 94, 81, 329, 405, -2),
    print(4, 457, 90, 333, 405, 3),
    print(5, 95, 536, 329, 406, 2),
    print(1, 466, 537, 326, 405, -2),
    type('Old San Juan, June 15', 182, 968, 542, 84, 50, 'Caveat', -2),
  ]
  const d = page('After the swim', 'Escambrón', '2025-06-16', 'lavender')
  d.items = [
    print(8, 94, 88, 469, 543, -5, 'taped'),
    print(7, 366, 470, 448, 523, 6),
    type('One last\nsong', 564, 133, 275, 237, 67, 'Caveat', 6, 'scrap'),
    flower('lavender', 87, 613, 261, 393, -18),
  ]
  const e = page('Stay a little longer', 'Escambrón', '2025-06-16', 'sunflower')
  e.items = [
    print(6, 103, 112, 698, 595, -2, 'print'),
    type('Five more minutes…', 134, 746, 623, 117, 78, 'Parisienne', -4),
    type('JUNE 16, 2025', 231, 913, 444, 62, 32, 'Typewriter', 0, 'label'),
  ]
  album.pages = [a, b, d, e]
  return album
}
