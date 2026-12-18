import { lazy, Suspense, Component, useEffect, useRef, type ReactNode } from 'react'
import type { SceneProps, View } from '../scene/common'
import { paint } from '../album/draw'
import { resources } from '../album/paper'
import { gardenInvitation } from '../album/invitation'
import { W, H, hitTest } from '../album/model'

const FlatGarden = lazy(() => import('../garden/FlatGarden'))

export class BookBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { failed: boolean }
> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}
function transform(view: View, closed: boolean) {
  return `translate(${view.panX}px, ${view.panY}px) scale(${view.zoom}) rotateX(${view.tiltX}rad) rotateY(${view.tiltY}rad) rotate(${closed ? -5 : 0}deg)`
}

export function FlatBook({
  garden,
  onGardenSettled,
  album,
  index,
  single,
  view,
  pinch,
  onReady,
  onFinish,
  onHit,
  move,
  highlight,
  reduce,
}: SceneProps) {
  const ref = useRef<HTMLDivElement>(null)
  const closed = index === -1
  const book = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!pinch) return
    let frame: number
    const update = () => {
      if (book.current) book.current.style.transform = transform(pinch.current, closed)
      frame = requestAnimationFrame(update)
    }
    update()
    return () => cancelAnimationFrame(frame)
  }, [pinch, closed])
  useEffect(() => {
    let ignore = false
    if (garden) return
    onGardenSettled(false)
    const dest = move?.to ?? index
    const cover = dest === -1
    const pages = cover ? [album.cover] : album.pages.slice(dest, dest + (single ? 1 : 2))
    let timer: number | undefined
    const fade =
      move && !reduce
        ? new Promise<void>((resolve) => {
            timer = window.setTimeout(resolve, move.swipe ? 540 : 320)
          })
        : undefined
    const painted = Promise.all(
      pages.map(async (p) => {
        const c = document.createElement('canvas')
        c.width = W
        c.height = H
        paint(c.getContext('2d')!, p, await resources(p), { trim: cover && album.trim, highlight })
        c.onpointerdown = (e) => {
          if (cover) {
            onHit('cover')
            return
          }
          if (p === gardenInvitation) return onHit(gardenInvitation.id)
          const item = hitTest(
            p.items.filter((i) => i.kind === 'photo' && i.asset),
            (W * e.offsetX) / c.clientWidth,
            (H * e.offsetY) / c.clientHeight,
          )
          if (item) onHit(item.id)
        }
        return c
      }),
    )
    Promise.all([painted, fade]).then(([nodes]) => {
      if (!ignore && ref.current) {
        ref.current.replaceChildren(...nodes)
        onReady()
        if (move) onFinish()
      }
    })
    return () => {
      ignore = true
      clearTimeout(timer)
    }
  }, [onGardenSettled, garden, album, index, single, highlight, onReady, onHit, onFinish, move, reduce])
  if (garden)
    return (
      <Suspense fallback={null}>
        <FlatGarden onSettled={onGardenSettled} />
      </Suspense>
    )
  return (
    <div
      className={'flat-book ' + (closed ? 'closed ' : '') + (move ? 'flipping' : '')}
      ref={book}
      style={{
        transform: transform(view, closed),
        transitionDuration: move?.swipe ? '0.5s' : undefined,
      }}
    >
      <div ref={ref} />
      {closed && <div className="flat-band" style={{ backgroundColor: album.ribbon }} />}
    </div>
  )
}
