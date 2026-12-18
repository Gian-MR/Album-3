import { petNames } from './petNames'
import { useEffect, useRef } from 'react'
import { loadFlower } from '../flowers/load'
import { landscape } from './landscape'
import { layout } from './life'
import { models, type Model } from './models'

// Project the same point samples once for browsers without WebGL.
export default function FlatGarden({ onSettled }: { onSettled: (visible: boolean) => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    let names: ReturnType<typeof petNames> | undefined
    let alive = true
    const observer = new ResizeObserver(() => void paint())
    async function paint() {
      const flowers = await Promise.all([loadFlower('garden-sunflower'), loadFlower('garden-lily')])
      if (!alive) return
      const w = canvas.clientWidth,
        h = canvas.clientHeight
      if (!w || !h) return
      const sky = landscape(w, h),
        life = layout(w, h)
      const { plants, animals } = life
      // The flat projection draws the standing pose.
      for (const animal of animals) animal.rest = 0
      names?.dispose()
      names = petNames(canvas, life)
      canvas.width = sky.width
      canvas.height = sky.height
      const c = canvas.getContext('2d')!
      c.drawImage(sky, 0, 0)
      const img = c.getImageData(0, 0, canvas.width, canvas.height)
      const ratio = canvas.width / w
      function dot(x: number, y: number, r: number, b: Float32Array, i: number) {
        const X = Math.round(x * ratio),
          Y = Math.round(y * ratio)
        for (let u = X; u < X + r; u++)
          for (let v = Y; v < Y + r; v++) {
            if (u < 0 || v < 0 || u >= canvas.width || v >= canvas.height) continue
            const j = (v * canvas.width + u) * 4
            img.data[j] = b[i] * 209 + 40
            img.data[j + 1] = b[i + 1] * 209 + 33
            img.data[j + 2] = b[i + 2] * 209 + 28
          }
      }
      function bed(front: boolean) {
        for (const p of plants) {
          if (p.front !== front) continue
          const b = flowers[Number(p.lily)][0]
          for (let i = 0; i < b.length; i += 11 * (p.s < 24 ? 5 : 1)) {
            const y = b[i + 1] + 2.5
            dot(
              p.x + p.s * (b[i] + p.lean * y),
              p.y - p.s * y,
              Math.max(1, p.s * 0.034) * ratio,
              b,
              i + 3,
            )
          }
        }
      }
      bed(false)
      const cache = new Map<Model, Float32Array>()
      for (const a of animals) {
        if (!cache.has(a.model)) cache.set(a.model, models[a.model]().dots)
        const b = cache.get(a.model)!
        for (let i = 0; i < b.length; i += 8) {
          if (a.land && b[i + 3] < 0) continue
          dot(
            a.x + a.s * b[i] * a.facing,
            a.y - a.s * b[i + 1],
            Math.max(1, a.s * 0.036) * ratio,
            b,
            i + 4,
          )
        }
      }
      bed(true)
      c.putImageData(img, 0, 0)
      onSettled(true)
    }
    observer.observe(canvas)
    return () => {
      alive = false
      names?.dispose()
      observer.disconnect()
    }
  }, [onSettled])
  return <canvas ref={ref} style={{ width: '100%', height: '100%', position: 'absolute', inset: 0 }} />
}
