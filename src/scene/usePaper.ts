import { useEffect, useState } from 'react'
import * as T from 'three'
import { pageCanvas } from '../album/draw'
import type { Album, Page } from '../album/model'

export type Papers = Map<Page, T.CanvasTexture>
export function usePapers(album: Album, pages: Page[], highlight?: string) {
  const [maps, set] = useState<Papers>(new Map())
  const [cache] = useState(() => new Map<Page, { map: T.CanvasTexture; highlight?: string }>())
  // The document is immutable. Reuse each texture only as long as its leaf is nearby.
  useEffect(() => {
    let mounted = true
    Promise.all(
      pages.map(async (page) => {
        const mark =
          highlight && page.items.some((item) => item.id === highlight) ? highlight : undefined
        const hit = cache.get(page)
        if (hit && hit.highlight === mark) return
        const surface = await pageCanvas(
          page,
          { trim: album.cover === page && album.trim, highlight: mark },
          innerWidth < 650 ? 1.2 : 1.5,
        )
        if (!mounted) return
        const map = new T.CanvasTexture(surface)
        map.colorSpace = T.SRGBColorSpace
        map.anisotropy = 4
        hit?.map.dispose()
        cache.set(page, { map, highlight: mark })
      }),
    ).then(() => {
      if (!mounted) return
      cache.forEach(({ map }, page) => {
        if (!pages.includes(page)) {
          map.dispose()
          cache.delete(page)
        }
      })
      set(new Map([...cache].map(([p, { map }]) => [p, map])))
    })
    return () => {
      mounted = false
    }
  }, [cache, pages, highlight, album])
  useEffect(
    () => () => {
      cache.forEach((v) => v.map.dispose())
      cache.clear()
    },
    [cache],
  )
  return maps
}
