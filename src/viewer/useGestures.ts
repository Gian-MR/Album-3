import { useCallback, useRef, type PointerEvent as RP } from 'react'
import { clamp } from '../album/model'
import { rest, type View } from '../scene/common'

type Pt = { x: number; y: number }
type Options = {
  view: View
  setView: (v: View) => void
  closed: boolean
  turning: boolean
  tool: 'pan' | 'rotate'
  open: () => void
  step: (n: number) => void
  onSelect: (id: string) => void
}
export function useGestures({ view, setView, closed, turning, tool, open, step, onSelect }: Options) {
  const pull = useRef(0),
    pullSide = useRef(1),
    hit = useRef('')
  const contacts = useRef(new Map<number, Pt>())
  const start = useRef({ x: 0, y: 0, dist: 0, view, gesture: false })
  const onHit = useCallback((id: string) => {
    if (id === 'left-tail' || id === 'right-tail') {
      pullSide.current = id === 'left-tail' ? -1 : 1
      hit.current = 'cover'
    } else hit.current = id
  }, [])
  const distance = () => {
    const [a, b] = [...contacts.current.values()]
    return b ? Math.hypot(b.x - a.x, b.y - a.y) : 0
  }
  const clear = () => {
    contacts.current.clear()
    pull.current = 0
    hit.current = ''
  }
  const handlers = {
    onPointerDownCapture: (e: RP) => {
      if (turning || e.button !== 0) return
      hit.current = ''
      if (closed) pullSide.current = 1
      const x = e.clientX,
        y = e.clientY
      contacts.current.set(e.pointerId, { x, y })
      start.current = { x, y, dist: distance(), view, gesture: contacts.current.size > 1 }
    },
    onPointerMove: (e: RP) => {
      const points = contacts.current
      if (!points.has(e.pointerId) || turning) return
      points.set(e.pointerId, { x: e.clientX, y: e.clientY })
      const { x, y, view: v, gesture, dist } = start.current
      const dx = e.clientX - x,
        dy = e.clientY - y
      if (gesture) {
        if (points.size >= 2)
          setView({ ...v, zoom: clamp((v.zoom * distance()) / Math.max(1, dist), 0.75, 3) })
        return
      }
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
      } else if (v.zoom > 1.01) {
        const mx = innerWidth * v.zoom * 0.39,
          my = innerHeight * v.zoom * 0.39
        setView({ ...v, panX: clamp(v.panX + dx, -mx, mx), panY: clamp(v.panY + dy, -my, my) })
      }
    },
    onPointerUp: (e: RP) => {
      if (!contacts.current.delete(e.pointerId)) return
      const id = hit.current
      const { x, y, gesture } = start.current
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
      if (dist < 8 && id) {
        onSelect(id)
        return
      }
      if (tool === 'pan' && view.zoom <= 1.01 && Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy) * 1.2)
        step(dx < 0 ? 1 : -1)
    },
    onPointerCancel: clear,
    onPointerLeave: (e: RP) => {
      if (e.pointerType === 'mouse') clear()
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
  return { handlers, pull, pullSide, onHit }
}
