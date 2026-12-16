import { createPage, frame, type Album, type Media, type Photo } from '../album/model'
export type Upload = { asset: Media; title: string }
export function insertMedia(album: Album, index: number, files: Upload[], target?: string) {
  const pages = album.pages.slice()
  let page = { ...(index === -1 ? album.cover : pages[index]) }
  page.items = page.items.slice()
  const first = page
  let selected = '',
    selectedPage = index,
    added = 0
  for (const [n, file] of files.entries()) {
    let slot = page.items.find((i): i is Photo => i.kind === 'photo' && n === 0 && i.id === target)
    if (!slot) slot = page.items.find((i): i is Photo => i.kind === 'photo' && !i.asset)
    if (
      !slot &&
      files.length > 1 &&
      page.items.filter((i) => i.kind === 'photo').length >= 4 &&
      index !== -1
    ) {
      page = createPage('grid')
      pages.splice(index + 1 + added++, 0, page)
      slot = page.items[0] as Photo
    }
    if (!slot) {
      const count = page.items.filter((i) => i.kind === 'photo').length
      if (count === 0 && files.length === 1) slot = frame(218, 246, 466, 568, -3)
      else
        slot = frame(
          80 + (count % 2) * 389 + (count % 4) * 5,
          85 + Math.floor((count % 4) / 2) * 478,
          345,
          416,
          count % 2 ? 4 : -4,
        )
      page.items.push(slot)
    }
    const replacing = slot.id === target
    const print: Photo = {
      ...slot,
      asset: file.asset,
      zoom: 1,
      focusX: 50,
      focusY: 50,
      title: replacing && slot.asset && !slot.asset.sample ? slot.title : file.title,
    }
    if (slot.asset?.sample) Object.assign(print, { notes: '', place: '', date: '', people: [] })
    if (!selected) {
      selected = print.id
      selectedPage = index + added
    }
    page.items[page.items.indexOf(slot)] = print
  }
  if (index !== -1) pages[index] = first
  return {
    album: { ...album, cover: index === -1 ? first : album.cover, pages },
    selected,
    selectedPage,
  }
}
