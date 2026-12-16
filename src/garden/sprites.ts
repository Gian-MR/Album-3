import * as T from 'three'
import { models, type Model } from './models'

// Rasterize the original points and paired filaments once. Coordinates here
// and in the texture are bottom-up, like the animal shaders.
function raster(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!
  const image = ctx.createImageData(width, height)
  const pixels = image.data
  function dot(x: number, y: number, d: number, b: Float32Array, i: number, alpha: number) {
    const left = x - d / 2,
      top = height - y - d / 2
    for (let j = Math.max(0, Math.floor(top)); j < Math.min(height, top + d); j++)
      for (let k = Math.max(0, Math.floor(left)); k < Math.min(width, left + d); k++) {
        const coverage =
          (Math.min(j + 1, top + d) - Math.max(j, top)) * (Math.min(k + 1, left + d) - Math.max(k, left))
        const a = coverage * alpha,
          idx = 4 * (j * width + k)
        const out = a + (pixels[idx + 3] / 255) * (1 - a)
        if (!out) continue
        const weight = a / out
        // Match the warm tint in flowers/shader.js.
        pixels[idx] += (b[i] * 209 + 40 - pixels[idx]) * weight
        pixels[idx + 1] += (b[i + 1] * 209 + 33 - pixels[idx + 1]) * weight
        pixels[idx + 2] += (b[i + 2] * 209 + 28 - pixels[idx + 2]) * weight
        pixels[idx + 3] = out * 255
      }
  }
  function line(x: number, y: number, X: number, Y: number, b: Float32Array, i: number, alpha: number) {
    const count = Math.ceil(Math.hypot(X - x, Y - y))
    for (let j = 0; j < count; j++)
      dot(x + ((X - x) * j) / count, y + ((Y - y) * j) / count, 1, b, i, alpha)
  }
  return {
    dot,
    line,
    finish() {
      ctx.putImageData(image, 0, 0)
      return canvas
    },
  }
}

export function texture(canvas: HTMLCanvasElement) {
  const map = new T.CanvasTexture(canvas)
  map.premultiplyAlpha = true
  map.generateMipmaps = false
  map.minFilter = T.LinearFilter
  return map
}

const flowerCache = new WeakMap<Float32Array, Map<string, HTMLCanvasElement>>()
export function flowerImage(data: Float32Array[], layer: number, compact: boolean, angle: number) {
  const key = [layer, compact, angle].join('/')
  const cache = flowerCache.get(data[0]) ?? new Map<string, HTMLCanvasElement>()
  const saved = cache.get(key)
  if (saved) return saved
  const unit = [40, 80, 128][layer],
    stride = [10, 3, 1][layer] * (compact ? 2 : 1)
  const tile = raster(unit * 3, unit * 4)
  const diameter =
    unit * Math.max(0.039, (layer === 0 ? 1.15 : 1.72) / ([18, 40, 60][layer] * (compact ? 0.73 : 1)))
  for (let k = 0; k < 2; k++) {
    const b = data[k]
    for (let i = 0; i < b.length; i += 11 * stride * (k + 1)) {
      const x = (1.5 + b[i] + angle * b[i + 2]) * unit,
        y = (2.6 + b[i + 1]) * unit
      if (k) tile.line(x, y, x + b[i + 17] * unit, y + b[i + 18] * unit, b, i + 3, 0.85)
      else tile.dot(x, y, diameter, b, i + 3, 1)
    }
  }
  const image = tile.finish()
  cache.set(key, image)
  flowerCache.set(data[0], cache)
  return image
}

// Separate tiles keep fur and markings attached to each articulated part.
// A single indexed mesh draws the entire animal, including its resting pose.
export function animalSprite(model: Model, land: boolean) {
  const { dots, lines } = models[model]()
  const order = land ? [2, 3, 4, 0, 5, 6, 1] : [-1, 1, 0]
  const unit = land ? 96 : 56
  const bounds = order.map((part) => {
    let x = Infinity,
      y = Infinity,
      X = -Infinity,
      Y = -Infinity
    for (const b of [dots, lines])
      for (let i = 0; i < b.length; i += 8)
        if (b[i + 3] === part) {
          x = Math.min(x, b[i])
          y = Math.min(y, b[i + 1])
          X = Math.max(X, b[i])
          Y = Math.max(Y, b[i + 1])
        }
    return {
      part,
      x: x - 0.07,
      y: y - 0.07,
      w: Math.ceil((X - x + 0.14) * unit),
      h: Math.ceil((Y - y + 0.14) * unit),
      offset: 0,
    }
  })
  let width = 0,
    height = 0
  for (const rect of bounds) {
    rect.offset = width
    width += rect.w
    height = Math.max(height, rect.h)
  }
  const tile = raster(width, height)
  const points: number[] = [],
    uv: number[] = [],
    parts: number[] = [],
    indices: number[] = []
  for (const rect of bounds) {
    const { part, x, y, w, h, offset } = rect
    for (const b of land ? [lines, dots] : [dots, lines]) {
      for (let i = 0; i < b.length; i += b === dots ? 8 : 16) {
        if (b[i + 3] !== part) continue
        const px = offset + (b[i] - x) * unit,
          py = (b[i + 1] - y) * unit
        if (b === dots) tile.dot(px, py, land ? 3.65 : 3.1, b, i + 4, b[i + 7])
        else tile.line(px, py, offset + (b[i + 8] - x) * unit, (b[i + 9] - y) * unit, b, i + 4, b[i + 7])
      }
    }
    const n = land ? 10 : 5
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= n; i++) {
        const u = (i * w) / n,
          v = (j * h) / n,
          a = parts.length
        points.push(x + u / unit, y + v / unit, 0)
        uv.push((offset + u) / width, v / height)
        parts.push(part)
        if (i < n && j < n) indices.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1)
      }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geometry.setAttribute('part', new T.Float32BufferAttribute(parts, 1))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.setIndex(indices)
  return { geometry, map: texture(tile.finish()) }
}
