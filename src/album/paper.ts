import { H, W, type Material, type Page } from './model'
import { source } from './sources'
import kraft from '../assets/kraft.webp'
import ivory from '../assets/ivory.webp'
import linen from '../assets/linen.webp'
import leather from '../assets/leather.webp'
import gypsophila from '../assets/gypsophila.webp'
import lavender from '../assets/lavender.webp'
import cosmos from '../assets/cosmos.webp'
import sunflower from '../assets/sunflower.webp'
import fern from '../assets/fern.webp'

const materials = { kraft, ivory, linen, leather }
export const plants = { sunflower, gypsophila, lavender, cosmos, fern }
export type Ctx = CanvasRenderingContext2D
const images = new Map<string, Promise<HTMLImageElement | undefined>>()
function image(path: string) {
  let promise = images.get(path)
  if (!promise) {
    promise = new Promise<HTMLImageElement | undefined>((resolve) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => resolve(undefined)
      img.src = source(path)
    })
    if (images.size > 65) images.delete(images.keys().next().value!)
    images.set(path, promise)
  }
  return promise
}
let fontsReady: Promise<unknown> | undefined
export async function resources(p: Page) {
  fontsReady ??= Promise.all(
    [
      '600 48px Cormorant',
      '400 40px Caveat',
      '400 40px Parisienne',
      '400 40px Dancing',
      '400 25px Typewriter',
      '400 20px DM',
    ].map((f) => document.fonts.load(f).catch(() => {})),
  )
  const paths = new Set([materials[p.material]])
  for (const item of p.items) {
    if (item.kind === 'photo' && item.asset) paths.add(item.asset.preview)
    if (item.kind === 'decoration' && item.design in plants)
      paths.add(plants[item.design as keyof typeof plants])
  }
  const entries = await Promise.all([...paths].map(async (path) => [path, await image(path)] as const))
  await fontsReady
  return new Map(entries)
}
export type Images = Awaited<ReturnType<typeof resources>>

export function paper(ctx: Ctx, mat: Material, color: string, images: Images) {
  ctx.fillStyle = color
  ctx.fillRect(0, 0, W, H)
  const texture = images.get(materials[mat])
  if (texture) {
    ctx.save()
    const pattern = ctx.createPattern(texture, 'repeat')!
    pattern.setTransform(new DOMMatrix().scale(mat === 'linen' ? 0.37 : mat === 'leather' ? 0.58 : 0.8))
    ctx.fillStyle = pattern
    ctx.globalCompositeOperation = 'luminosity'
    ctx.globalAlpha = mat === 'linen' ? 0.58 : mat === 'kraft' ? 0.45 : 0.32
    ctx.fillRect(0, 0, W, H)
    ctx.restore()
  }
  const light = ctx.createLinearGradient(0, 0, W * 0.8, H)
  light.addColorStop(0, '#fff0ce30')
  light.addColorStop(0.53, '#fff0ce04')
  light.addColorStop(1, '#3c170b19')
  ctx.fillStyle = light
  ctx.fillRect(0, 0, W, H)
}

export function coverTrim(ctx: Ctx) {
  ctx.save()
  ctx.strokeStyle = '#57341b70'
  ctx.lineWidth = 2
  ctx.shadowColor = '#ffffefc9'
  ctx.shadowOffsetY = 1.7
  ctx.beginPath()
  ctx.roundRect(65, 30, W - 94, H - 60, 8)
  ctx.stroke()
  ctx.lineWidth = 1.4
  ctx.setLineDash([7, 5])
  ctx.beginPath()
  ctx.roundRect(74, 39, W - 112, H - 78, 5)
  ctx.stroke()
  ctx.restore()
}

export function shadow(ctx: Ctx, dx = 3, dy = 6, blur = 10, color = '#30170460') {
  const scale = ctx.getTransform()
  const factor = Math.hypot(scale.a, scale.b)
  ctx.shadowOffsetX = dx * factor
  ctx.shadowOffsetY = dy * factor
  ctx.shadowBlur = blur * factor
  ctx.shadowColor = color
}

export function torn(ctx: Ctx, w: number, h: number, size: number) {
  ctx.beginPath()
  const r = (i: number) => size * (Math.sin(i * 789.31) * 0.55 + Math.sin(i * 12.99) * 0.45)
  for (let i = 0; i < w; i += 4) ctx.lineTo(i, r(i) * 0.35)
  for (let i = 0; i < h; i += 4) ctx.lineTo(w + r(i + 4), i)
  for (let i = w; i > 0; i -= 4) ctx.lineTo(i, h + r(i) * 0.35)
  for (let i = h; i > 0; i -= 4) ctx.lineTo(r(i), i)
  ctx.closePath()
}
export function tape(ctx: Ctx, w: number, h: number, color: string) {
  ctx.save()
  torn(ctx, w, h, 7)
  ctx.clip()
  ctx.globalAlpha = 0.76
  ctx.fillStyle = color
  ctx.fillRect(-9, -4, w + 18, h + 9)
  ctx.globalAlpha = 0.35
  for (let i = 0; i < w; i += 2) {
    ctx.fillStyle = 'rgba(255,250,229,' + (Math.sin(i * 43.1) * 0.2 + 0.2) + ')'
    ctx.fillRect(i, -1, 1, h + 3)
  }
  ctx.restore()
}
