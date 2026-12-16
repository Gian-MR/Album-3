import { W, H, type Page, type Photo, type Decoration, type Lettering, type Item } from './model'
import { type Images, type Ctx, plants, resources, coverTrim, paper, tape, torn, shadow } from './paper'

function drawPrint(ctx: Ctx, p: Photo, img: HTMLImageElement | undefined, edit: boolean) {
  const { w, h } = p
  if (!p.asset && !edit) return
  const border = p.style === 'plain' ? 0 : Math.min(w, h) * 0.052
  const label = p.caption && (p.title || !p.asset) && p.style !== 'plain'
  const bottom = p.style === 'instant' || p.style === 'taped' || label ? Math.min(w, h) * 0.181 : border
  const width = w - 2 * border,
    height = h - border - Math.min(bottom, h * 0.38)
  ctx.save()
  shadow(ctx)
  ctx.fillStyle = '#fffcf1'
  ctx.fillRect(0, 0, w, h)
  ctx.restore()
  ctx.save()
  ctx.beginPath()
  ctx.rect(border, border, width, height)
  ctx.clip()
  if (img) {
    const scale = Math.max(width / img.width, height / img.height) * p.zoom
    const dw = img.width * scale,
      dh = img.height * scale
    ctx.drawImage(
      img,
      border + ((width - dw) * p.focusX) / 100,
      border + ((height - dh) * p.focusY) / 100,
      dw,
      dh,
    )
    const gloss = ctx.createLinearGradient(0, 0, w, h)
    gloss.addColorStop(0, '#fff5db35')
    gloss.addColorStop(0.5, '#fffbf108')
    gloss.addColorStop(0.53, '#fffbf100')
    ctx.fillStyle = gloss
    ctx.fillRect(0, 0, w, h)
  } else {
    ctx.fillStyle = '#e3d6c4'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#735544'
    ctx.textAlign = 'center'
    ctx.font = '500 ' + Math.min(w / 11, h / 9) + 'px DM'
    ctx.fillText(p.asset ? 'Unavailable' : '+ Add photo', w / 2, border + height * 0.55, width * 0.9)
  }
  if (p.asset?.kind === 'video') {
    ctx.translate(w / 2, border + height / 2)
    const r = Math.min(width, height) * 0.13
    ctx.fillStyle = '#210e0b99'
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = 'white'
    ctx.beginPath()
    ctx.moveTo(-r * 0.25, -r * 0.44)
    ctx.lineTo(r * 0.49, 0)
    ctx.lineTo(-r * 0.25, r * 0.44)
    ctx.fill()
  }
  ctx.restore()
  if (label && p.asset) {
    ctx.fillStyle = '#34241d'
    ctx.font = '400 ' + Math.min(w * 0.115, h * 0.098) + 'px Caveat'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(p.title, w / 2, h - bottom * 0.53, width)
  }
  if (p.style === 'taped') {
    ctx.save()
    ctx.translate(w * 0.276, -w * 0.04)
    ctx.rotate(-0.04)
    tape(ctx, w * 0.45, w * 0.099, '#e1c497')
    ctx.restore()
  }
}
function drawWords(ctx: Ctx, item: Lettering) {
  const { w, h, text, align, color, font, paper } = item
  const pad = paper === 'scrap' || paper === 'label' ? Math.min(w, h) * 0.13 : 0
  const width = w - 2 * pad
  if (pad) {
    ctx.save()
    shadow(ctx, 1, 3, 4, '#3520104d')
    ctx.fillStyle = paper === 'scrap' ? '#f9efd8' : '#fffcf3'
    if (paper === 'scrap') {
      torn(ctx, w, h, 6)
      ctx.fill()
    } else ctx.fillRect(0, 0, w, h)
    ctx.restore()
  }
  ctx.fillStyle = color
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  let size = item.size,
    lines: string[] = []
  // Fit hand lettering to the note without losing paragraph breaks.
  do {
    ctx.font = (font === 'Cormorant' ? '600 ' : '400 ') + size + 'px ' + font
    lines = []
    for (const paragraph of text.split('\n')) {
      let line = ''
      for (const word of paragraph.split(' ')) {
        const joined = line ? line + ' ' + word : word
        if (line && ctx.measureText(joined).width > width) {
          lines.push(line)
          line = word
        } else line = joined
      }
      lines.push(line)
    }
    if (lines.length * size * 1.1 <= h - pad * 1.4 || size <= 8) break
    size = Math.max(8, size * 0.94)
  } while (true)
  if (paper === 'embossed') shadow(ctx, 1, 2, 1.1, '#fff8dfe6')
  const x = align === 'left' ? pad : align === 'right' ? w - pad : w / 2
  const step = Math.min(size * 1.13, (h - pad * 2) / lines.length)
  ctx.beginPath()
  ctx.rect(0, -2, w, h + 4)
  ctx.clip()
  lines.forEach((line, index) => {
    const y = h / 2 + (index - (lines.length - 1) / 2) * step + size * 0.04
    ctx.fillText(line, x, y, width)
  })
}
function drawDecoration(ctx: Ctx, item: Decoration, images: Images) {
  const { w, h, color, design } = item
  if (design === 'tape') {
    tape(ctx, w, h, color)
    return
  }
  shadow(ctx, 2, 4, 4, '#31190c54')
  if (design in plants) {
    const img = images.get(plants[design as keyof typeof plants])
    if (img) ctx.drawImage(img, 0, 0, w, h)
    return
  }
  ctx.fillStyle = color
  if (design === 'envelope') {
    ctx.fillRect(0, 0, w, h)
    ctx.beginPath()
    ctx.moveTo(0, h)
    ctx.lineTo(w * 0.5, h * 0.43)
    ctx.lineTo(w, h)
    ctx.fillStyle = '#fff7db4d'
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(w, 0)
    ctx.lineTo(w * 0.5, h * 0.62)
    ctx.closePath()
    ctx.fillStyle = color
    ctx.fill()
    ctx.translate(w * 0.4, h * 0.39)
    ctx.scale(w * 0.2, h * 0.27)
    ctx.fillStyle = '#8d3740'
  } else ctx.scale(w, h)
  if (design === 'star') {
    ctx.beginPath()
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 0.23 : 0.5,
        angle = Math.PI * (i / 5 - 0.5)
      ctx.lineTo(0.5 + r * Math.cos(angle), 0.5 + r * Math.sin(angle))
    }
    ctx.fill()
  } else {
    ctx.fill(
      new Path2D(
        'M.49 .98 C.44 .85 .02 .51 .02 .26 C.02 -.07 .40 -.05 .50 .22 C.65 -.06 .98 -.02 .98 .28 C.98 .55 .60 .84 .49 .98',
      ),
    )
  }
}
export function drawItem(ctx: Ctx, item: Item, images: Images, edit: boolean) {
  ctx.save()
  ctx.translate(item.x + item.w / 2, item.y + item.h / 2)
  ctx.rotate((item.angle * Math.PI) / 180)
  ctx.translate(-item.w / 2, -item.h / 2)
  if (item.kind === 'photo')
    drawPrint(ctx, item, item.asset ? images.get(item.asset.preview) : undefined, edit)
  else if (item.kind === 'text') drawWords(ctx, item)
  else drawDecoration(ctx, item, images)
  ctx.restore()
}
export type PaintOptions = { trim?: boolean; edit?: boolean; highlight?: string }
export function paint(ctx: Ctx, p: Page, images: Images, opt: PaintOptions = {}) {
  ctx.setTransform(ctx.canvas.width / W, 0, 0, ctx.canvas.height / H, 0, 0)
  ctx.imageSmoothingQuality = 'high'
  paper(ctx, p.material, p.color, images)
  if (opt.trim) coverTrim(ctx)
  for (const item of p.items) {
    if (item.id === opt.highlight) {
      ctx.save()
      ctx.translate(item.x + item.w / 2, item.y + item.h / 2)
      ctx.rotate((item.angle * Math.PI) / 180)
      ctx.strokeStyle = '#fff5ae'
      ctx.lineWidth = 10
      shadow(ctx, 1, 4, 28, '#ffd800')
      ctx.strokeRect(-item.w / 2 - 8, -item.h / 2 - 8, item.w + 16, item.h + 16)
      ctx.restore()
    }
    drawItem(ctx, item, images, !!opt.edit)
  }
}
export async function pageCanvas(page: Page, opt: PaintOptions = {}, scale = 1.5) {
  const images = await resources(page)
  const c = document.createElement('canvas')
  c.width = W * scale
  c.height = H * scale
  paint(c.getContext('2d')!, page, images, opt)
  return c
}
