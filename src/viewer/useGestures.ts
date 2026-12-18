import { useCallback, useEffect, useRef, useState, type PointerEvent as RP } from 'react'
import { clamp } from '../album/model'
import { rest, type Motion, type TurnPreview, type View } from '../scene/common'

type Pt = { x: number; y: number }
type Options = {
  view: View
  setView: (v: View) => void
  mobile: boolean
  index: number
  last: boolean
  single: boolean
  reduce: boolean
  closed: boolean
  turning: boolean
  tool: 'pan' | 'rotate'
  open: () => void
  step: (n: number, swipe?: Motion['swipe']) => void
  onSelect: (id: string) => void
}
function pair(points: Map<number, Pt>) {
  const [a, b] = points.values()
  return {
    x: (a.x + b.x - innerWidth) / 2,
    y: (a.y + b.y - innerHeight) / 2,
    dist: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)),
  }
}

export function useGestures({
  view,
  setView,
  mobile,
  index,
  last,
  single,
  reduce,
  closed,
  turning,
  tool,
  open,
  step,
  onSelect,
}: Options) {
  const pull = useRef(0),
    pullSide = useRef(1),
    hit = useRef('')
  const contacts = useRef(new Map<number, Pt>())
  const start = useRef({ x: 0, y: 0, dist: 0, view, gesture: false, time: 0, dragged: false })
  const [pinch, setPinch] = useState<{ current: View } | null>(null)
  const live = useRef(view)
  const drag = useRef<TurnPreview | null>(null)
  const [previewTurn, setPreviewTurn] = useState<TurnPreview | null>(null)
  const frame = useRef(0)
  useEffect(() => () => cancelAnimationFrame(frame.current), [])
  function preview(next: TurnPreview | null) {
    cancelAnimationFrame(frame.current)
    drag.current = next
    setPreviewTurn(next)
  }
  function retract() {
    const page = drag.current
    if (!page) return
    const initial = page.progress.current
    const now = performance.now()
    const tick = () => {
      const t = (performance.now() - now) / 145
      if (t >= 1) return preview(null)
      page.progress.current = initial * (1 - t) ** 3
      frame.current = requestAnimationFrame(tick)
    }
    tick()
  }
  const onHit = useCallback((id: string) => {
    if (id === 'left-tail' || id === 'right-tail') {
      pullSide.current = id === 'left-tail' ? -1 : 1
      hit.current = 'cover'
    } else hit.current = id
  }, [])
  const clear = () => {
    contacts.current.clear()
    pull.current = 0
    hit.current = ''
    if (start.current.gesture) {
      setView(live.current)
      setPinch(null)
      start.current.gesture = false
    }
  }
  const handlers = {
    onPointerDownCapture: (e: RP) => {
      const points = contacts.current
      if (turning || e.button !== 0 || points.size >= 2) return
      if (drag.current) preview(null)
      hit.current = ''
      if (closed) pullSide.current = 1
      const x = e.clientX,
        y = e.clientY
      points.set(e.pointerId, { x, y })
      if (points.size === 1) {
        live.current = view
        start.current = { x, y, dist: 0, view, gesture: false, time: e.timeStamp, dragged: false }
      } else {
        pull.current = 0
        start.current = { ...start.current, ...pair(points), view: live.current, gesture: true }
        setPinch(live)
      }
    },
    onPointerMove: (e: RP) => {
      const points = contacts.current
      if (!points.has(e.pointerId) || turning) return
      points.set(e.pointerId, { x: e.clientX, y: e.clientY })
      const { x, y, view: v, gesture, dist } = start.current
      const dx = e.clientX - x,
        dy = e.clientY - y
      if (gesture) {
        // Keep the point under the midpoint anchored while both fingers travel.
        if (points.size < 2) return
        const p = pair(points)
        const zoom = clamp((v.zoom * p.dist) / dist, 0.75, 3)
        const ratio = zoom / v.zoom
        const mx = innerWidth * zoom * 0.39,
          my = innerHeight * zoom * 0.39
        live.current = {
          ...v,
          zoom,
          panX: clamp(p.x + (v.panX - x) * ratio, -mx, mx),
          panY: clamp(p.y + (v.panY - y) * ratio, -my, my),
        }
        return
      }
      if (Math.hypot(dx, dy) >= 8) start.current.dragged = true
      if (closed) {
        pull.current = clamp(Math.hypot(dx, dy) / Math.min(310, innerWidth * 0.47), 0, 0.48)
        return
      }
      if (tool === 'rotate' || e.shiftKey) {
        setView({
          ...v,
          tiltX: clamp(v.tiltX + dy * 0.005, -0.58, 0.58),
          tiltY: clamp(v.tiltY + dx * 0.005, -0.67, 0.67),
        })
      } else if (mobile || e.pointerType === 'touch') {
        if (reduce || !start.current.dragged) return
        const direction = dx < 0 ? 1 : -1
        const to = index + direction * (single ? 1 : 2)
        if (to < 0 || (last && direction > 0) || Math.abs(dx) < Math.abs(dy) * 1.15) {
          if (drag.current) preview(null)
          return
        }
        if (drag.current?.to !== to) preview({ from: index, to, progress: { current: 0 } })
        // On a single page the previous leaf starts offscreen, behind the binding.
        const travel = Math.min(1, Math.abs(dx) / innerWidth)
        drag.current!.progress.current = single
          ? direction < 0
            ? 0.9 * Math.sqrt(travel)
            : 0.4 * travel
          : 0.8 * travel
      } else if (v.zoom > 1.01) {
        const mx = innerWidth * v.zoom * 0.39,
          my = innerHeight * v.zoom * 0.39
        setView({ ...v, panX: clamp(v.panX + dx, -mx, mx), panY: clamp(v.panY + dy, -my, my) })
      }
    },
    onPointerUp: (e: RP) => {
      if (!contacts.current.delete(e.pointerId)) return
      const id = hit.current
      const { x, y, gesture, time, dragged } = start.current
      if (contacts.current.size) return
      clear()
      if (turning || gesture) return
      const dx = e.clientX - x,
        dy = e.clientY - y
      const dist = Math.hypot(dx, dy)
      if (closed) {
        if (id === 'cover' || dist > 34) open()
        return
      }
      if (!dragged && dist < 8 && id) {
        onSelect(id)
        return
      }
      const touch = mobile || e.pointerType === 'touch'
      const speed = Math.abs(dx) / Math.max(1, e.timeStamp - time)
      const threshold = touch ? (speed > 0.45 ? 18 : Math.min(48, innerWidth * 0.1)) : 46
      if (
        tool === 'pan' &&
        !e.shiftKey &&
        (touch || view.zoom <= 1.01) &&
        Math.abs(dx) >= threshold &&
        Math.abs(dx) > Math.abs(dy) * 1.15
      ) {
        const progress = drag.current?.progress.current ?? 0
        preview(null)
        step(dx < 0 ? 1 : -1, touch ? { progress, speed } : undefined)
      } else retract()
    },
    onPointerCancel: () => {
      clear()
      preview(null)
    },
    onPointerLeave: (e: RP) => {
      if (e.pointerType === 'mouse') {
        clear()
        preview(null)
      }
    },
    onDoubleClick: () => {
      if (!closed && !turning) setView(view.zoom > 1 ? rest : { ...view, zoom: 1.65 })
    },
    onWheel: (e: React.WheelEvent) => {
      if (!closed && !turning) {
        const zoom = clamp(view.zoom - e.deltaY * 0.0018, 0.75, 3)
        setView({ ...view, zoom, panX: zoom > 1 ? view.panX : 0, panY: zoom > 1 ? view.panY : 0 })
      }
    },
  }
  return { handlers, pull, pullSide, onHit, previewTurn, pinch }
}
