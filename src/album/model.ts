export const W = 900,
  H = 1100
export const uid = () =>
  globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2)
export const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v))
export const sheets = { kraft: 'Kraft paper', ivory: 'Ivory paper', linen: 'Linen', leather: 'Leather' }
export const colors = { kraft: '#c49f72', ivory: '#fff8e6', linen: '#e8d1ad', leather: '#90482b' }
export const flowers = {
  rose: 'Garden roses',
  lily: 'Stargazer lilies',
  lavender: 'Lavender',
  sunflower: 'Sunflowers',
  hydrangea: 'Hydrangeas',
  spider: 'Spider lilies',
  bouquet: 'Mixed bouquet',
  none: 'No flowers',
}
export const fonts = {
  Caveat: 'Handwritten',
  Cormorant: 'Serif',
  Parisienne: 'Calligraphy',
  Dancing: 'Script',
  Typewriter: 'Typewriter',
  DM: 'Sans',
}
export const decorations = {
  sunflower: 'Pressed sunflower',
  cosmos: 'Cosmos',
  fern: 'Fern',
  gypsophila: 'Baby’s breath',
  lavender: 'Lavender',
  tape: 'Washi tape',
  heart: 'Heart',
  envelope: 'Envelope',
  star: 'Star',
}
export type Flower = { species: keyof typeof flowers; tint: string; motion: 'bloom' | 'fade' | 'still' }
export type Material = keyof typeof sheets
export type Media = { src: string; preview: string; kind: 'image' | 'video'; sample?: boolean }
export type Details = { title: string; notes: string; date: string; place: string; people: string[] }
type Bounds = { id: string; x: number; y: number; w: number; h: number; angle: number }
export type Photo = Bounds &
  Details & {
    kind: 'photo'
    asset?: Media
    style: 'instant' | 'print' | 'plain' | 'taped'
    zoom: number
    focusX: number
    focusY: number
    caption: boolean
  }
export type Lettering = Bounds & {
  kind: 'text'
  text: string
  size: number
  color: string
  font: keyof typeof fonts
  align: 'left' | 'center' | 'right'
  paper: 'bare' | 'scrap' | 'label' | 'embossed'
}
export type Decoration = Bounds & { kind: 'decoration'; design: keyof typeof decorations; color: string }
export type Item = Photo | Lettering | Decoration
export type Page = Details & {
  id: string
  material: Material
  color: string
  items: Item[]
  flower: Flower
}
export type Album = {
  animals?: import('../animals/shapes').Animals
  version: 1
  cover: Page
  pages: Page[]
  message: string
  ribbon: string
  trim: boolean
}
export const templates = {
  blank: 'Blank',
  single: 'One print',
  pair: 'Two prints',
  grid: 'Four prints',
  six: 'Six prints',
  story: 'Scrapbook',
  postcard: 'Postcard',
}
export type Layout = keyof typeof templates
const details = (): Details => ({ title: '', notes: '', date: '', place: '', people: [] })
export function frame(
  x: number,
  y: number,
  w: number,
  h: number,
  angle = 0,
  style: Photo['style'] = 'instant',
): Photo {
  return {
    ...details(),
    id: uid(),
    kind: 'photo',
    x,
    y,
    w,
    h,
    angle,
    style,
    zoom: 1,
    focusX: 50,
    focusY: 50,
    caption: true,
  }
}
export function lettering(
  text: string,
  x = 170,
  y = 480,
  w = 560,
  h = 135,
  size = 60,
  font: Lettering['font'] = 'Caveat',
  angle = 0,
  paper: Lettering['paper'] = 'bare',
  color = '#462d23',
): Lettering {
  return { id: uid(), kind: 'text', text, x, y, w, h, size, font, angle, paper, color, align: 'center' }
}
export function decoration(
  design: Decoration['design'],
  x = 310,
  y = 335,
  w = 265,
  h = 355,
  angle = 0,
  color = '#9c394b',
): Decoration {
  return { id: uid(), kind: 'decoration', x, y, w, h, angle, color, design }
}
export function templateItems(template: Layout): Item[] {
  switch (template) {
    case 'blank':
      return []
    case 'single':
      return [frame(125, 145, 650, 798, -3)]
    case 'pair':
      return [frame(95, 86, 475, 535, -6, 'taped'), frame(340, 467, 460, 530, 8)]
    case 'grid':
      return Array.from({ length: 4 }, (_, i) =>
        frame(80 + (i % 2) * 385, 93 + Math.floor(i / 2) * 476, 352, 433),
      )
    case 'six':
      return Array.from({ length: 6 }, (_, i) =>
        frame(86 + (i % 2) * 381, 64 + Math.floor(i / 2) * 330, 344, 304, 0, 'print'),
      )
    case 'story':
      return [
        frame(92, 110, 452, 540, -6, 'taped'),
        frame(418, 500, 386, 465, 7),
        lettering('A day to remember', 95, 718, 335, 180, 56, 'Caveat', -5, 'scrap'),
        decoration('cosmos', 530, 104, 256, 365, 14),
      ]
    case 'postcard':
      return [
        frame(99, 107, 694, 568, 1, 'print'),
        lettering('Wish you were here', 110, 724, 530, 175, 55, 'Parisienne', -4, 'label'),
        decoration('lavender', 585, 623, 232, 376, 24),
      ]
  }
}
export function layout(page: Page, template: Layout): Page {
  const filled = page.items.filter((item): item is Photo => item.kind === 'photo' && !!item.asset)
  const items = templateItems(template)
  const existing = page.items.filter((item) => item.kind !== 'photo')
  let n = 0
  const next = items.map((item) => {
    if (item.kind !== 'photo' || !filled[n]) return item
    const old = filled[n++]
    return { ...old, x: item.x, y: item.y, w: item.w, h: item.h, angle: item.angle, style: item.style }
  })
  return { ...page, items: [...next, ...filled.slice(n), ...existing] }
}
export function createPage(template: Layout = 'blank', title = ''): Page {
  return {
    ...details(),
    id: uid(),
    title,
    material: 'kraft',
    color: colors.kraft,
    items: templateItems(template),
    flower: { species: 'rose', motion: 'bloom', tint: '' },
  }
}
export function duplicatePage(page: Page): Page {
  return {
    ...structuredClone(page),
    id: uid(),
    items: page.items.map((item) => ({ ...structuredClone(item), id: uid() })),
  }
}
export function createAlbum(): Album {
  const cover = createPage('blank', 'Our Story')
  cover.color = '#ebd6b8'
  cover.material = 'linen'
  cover.items = [
    lettering(cover.title, 94, 339, 651, 200, 140, 'Parisienne', 0, 'embossed', '#713d33'),
    decoration('heart', 379, 560, 79, 73),
  ]
  return {
    version: 1,
    cover,
    message: 'For you, with love',
    ribbon: '#a34c5e',
    trim: true,
    pages: [createPage('blank', 'First memories')],
  }
}
export function hitTest(items: Item[], x: number, y: number) {
  return items.findLast((item) => {
    const a = (-item.angle * Math.PI) / 180,
      dx = x - item.x - item.w / 2,
      dy = y - item.y - item.h / 2
    return (
      Math.abs(dx * Math.cos(a) - dy * Math.sin(a)) <= item.w / 2 &&
      Math.abs(dx * Math.sin(a) + dy * Math.cos(a)) <= item.h / 2
    )
  })
}
export function usedSources(album: Album) {
  const paths = new Set<string>()
  for (const page of [album.cover, ...album.pages])
    for (const item of page.items) {
      if (item.kind === 'photo' && item.asset) {
        paths.add(item.asset.src)
        paths.add(item.asset.preview)
      }
    }
  return [...paths].sort()
}
export type Memory = Details & {
  id: string
  asset: Media
  page: number
  pageTitle: string
  pageNotes: string
  pageText: string
}
export function memories(album: Album): Memory[] {
  return album.pages.flatMap((p, page) => {
    const pageText = p.items.flatMap((i) => (i.kind === 'text' ? [i.text] : [])).join(' ')
    return p.items.flatMap((i) =>
      i.kind === 'photo' && i.asset
        ? [
            {
              id: i.id,
              title: i.title || p.title || 'Memory',
              asset: i.asset,
              place: i.place || p.place,
              notes: i.notes,
              date: i.date || p.date,
              people: i.people.length ? i.people : p.people,
              page,
              pageTitle: p.title,
              pageNotes: p.notes,
              pageText,
            },
          ]
        : [],
    )
  })
}
export type Filters = {
  search?: string
  place?: string
  person?: string
  from?: string
  to?: string
  kind?: string
}
const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/\s+/g, ' ')
    .toLowerCase()
export function together(m: Memory) {
  return m.people.includes('Him') && m.people.includes('Her')
}
export function matchMemories(all: Memory[], f: Filters) {
  const query = normalize(f.search?.trim() || '')
  return all.filter(
    (m) =>
      (!f.place || m.place === f.place) &&
      (!f.person || (f.person === 'Both' ? together(m) : m.people.includes(f.person))) &&
      (!f.from || m.date >= f.from) &&
      (!f.to || (m.date && m.date <= f.to)) &&
      (!f.kind || m.asset.kind === f.kind) &&
      (!query ||
        normalize(
          [m.title, m.notes, m.place, m.pageTitle, m.pageNotes, m.pageText, m.date, ...m.people].join(
            ' ',
          ),
        ).includes(query)),
  )
}
export function niceDate(date: string) {
  return date
    ? new Date(date + 'T12:00:00').toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : ''
}
