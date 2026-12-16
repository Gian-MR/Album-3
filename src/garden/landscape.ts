export function random(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}
const { sin, cos, PI } = Math
// Draw the stationary, distant part of the garden once at the viewport aspect.
// Clusters of short strokes give the hills and orchard the same grain as the filaments.
export function landscape(w: number, h: number) {
  const canvas = document.createElement('canvas')
  const ratio = Math.min(2, 2400 / w, 1800 / h)
  canvas.width = w * ratio
  canvas.height = h * ratio
  const c = canvas.getContext('2d')!,
    r = random(345)
  c.scale(ratio, ratio)
  const unit = Math.min(w * 1.35, h) / 800
  function gradient(y: number, end: number, ...colors: string[]) {
    const g = c.createLinearGradient(0, y, 0, end)
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
    return g
  }
  function oval(x: number, y: number, a: number, b: number, color: string, angle = 0) {
    c.fillStyle = color
    c.beginPath()
    c.ellipse(x, y, a, b, angle, 0, 2 * PI)
    c.fill()
  }
  function stroke(x: number, y: number, X: number, Y: number, width: number, color: string) {
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(X, Y)
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
  }
  c.fillStyle = gradient(0, h * 0.38, '#9ecbd4', '#f8e7c7', '#ffdda0')
  c.fillRect(0, 0, w, h)
  const sunX = w * 0.68,
    sunY = h * 0.145
  const glow = c.createRadialGradient(sunX, sunY, 0, sunX, sunY, 310 * unit)
  glow.addColorStop(0, '#ffffeb')
  glow.addColorStop(0.19, '#fff2b8b5')
  glow.addColorStop(1, '#ffe6ae00')
  c.fillStyle = glow
  c.fillRect(0, 0, w, h)
  oval(sunX, sunY, 32 * unit, 32 * unit, '#fffce0')
  for (let i = 0; i < 16; i++) {
    const x = r() * w,
      y = r() * h * 0.25,
      scale = (20 + r() * 52) * unit
    for (let j = 0; j < 80; j++) {
      const dx = r() * 2 - 1
      oval(
        x + dx * scale * 1.7,
        y - r() * scale * 0.32 * (1 - dx * dx),
        scale * (0.1 + r() * 0.5),
        scale * 0.09,
        '#fff7e716',
      )
    }
  }
  const hill = (x: number, i: number) =>
    h *
    (0.265 +
      i * 0.05 +
      0.027 * sin((9 * x) / w + 2 * i) +
      0.014 * sin((20 * x) / w + i) +
      0.004 * sin((53 * x) / w))
  ;['#b8bdb0', '#a5b599', '#859c73'].forEach((color, i) => {
    c.fillStyle = gradient(h * (0.22 + 0.05 * i), h * (0.38 + 0.05 * i), color, '#e5dba5')
    c.beginPath()
    c.moveTo(0, h)
    for (let x = 0; x <= w + 2; x += 2) c.lineTo(x, hill(x, i))
    c.lineTo(w, h)
    c.fill()
    for (let j = 0; j < 900; j++) {
      const x = r() * w,
        s = (1 + r() * 7) * (1 + i) * unit
      oval(x, hill(x, i), s * 0.54, s * 0.62, color + '77')
    }
  })
  const meadow = (x: number) => h * (0.397 + 0.025 * sin((x / w) * 5 - 1))
  c.fillStyle = gradient(h * 0.37, h, '#d9d884', '#a9bc69', '#bdc976', '#86a054', '#536e48')
  c.beginPath()
  c.moveTo(0, h)
  for (let x = 0; x <= w + 2; x += 2) c.lineTo(x, meadow(x))
  c.lineTo(w, h)
  c.fill()
  for (let i = 0; i < 4800; i++) {
    const x = w * r(),
      y = meadow(x) + h * r() * 0.65
    const light = sin((y / h) * 36 + 4 * sin((5 * x) / w)) + cos((x / w) * 13 + (y / h) * 6) + r()
    oval(
      x,
      y,
      unit * (8 + 75 * r()),
      unit * (1 + 9 * r()),
      light > 0.42 ? '#ffed9610' : '#344e4111',
      0.09 * sin((x / w) * 8),
    )
  }
  // The open gate frames the far edge of the clearing.
  c.lineCap = 'round'
  for (const side of [-1, 1]) {
    for (let i = 0; i * 56 * unit < w * 0.58; i++) {
      const x = w * (0.51 + 0.063 * side) + i * 56 * unit * side,
        y = meadow(x) + 0.023 * h
      const X = x + 56 * unit * side,
        Y = meadow(X) + 0.023 * h
      for (const dy of [12, 26]) {
        stroke(x, y - dy * unit, X, Y - dy * unit, 6 * unit, '#976e46')
        stroke(x, y - (dy + 2) * unit, X, Y - (dy + 2) * unit, 2 * unit, '#f5d396')
      }
      stroke(x, y, x - unit * 2, y - 35 * unit, 9 * unit, '#89613e')
      stroke(x - unit * 3, y, x - unit * 5, y - 35 * unit, 3 * unit, '#dfb177')
    }
  }
  function tree(x: number, y: number, s: number, pink: boolean) {
    oval(x, y, s * 0.84, s * 0.09, '#455e4533')
    stroke(x, y, x + s * 0.03, y - s * 0.7, s * 0.093, '#624635')
    stroke(x + s * 0.028, y, x + s * 0.05, y - s * 0.7, s * 0.023, '#cea171')
    const palette = pink
      ? ['#ad6762', '#d78977', '#f6b698', '#ffdfbf']
      : ['#506e49', '#829442', '#aebd55', '#e3d775']
    for (let i = 0; i < 15; i++) {
      const a = i * 2.4,
        dx = cos(a) * Math.sqrt(i / 15) * 0.54,
        dy = sin(a) * 0.21
      const X = x + s * dx,
        Y = y - s * (0.7 + dy + 0.14 * (1 - Math.abs(dx)))
      stroke(x, y - s * 0.34, X, Y, s * 0.028, '#725039')
      const radius = s * (0.15 + r() * 0.16)
      oval(X, Y, radius, radius * 0.82, palette[0])
      for (let j = 0; j < 1150; j++) {
        const u = r() * 2 - 1,
          v = r() * 2 - 1
        if (u * u + v * v > 1) continue
        const shade = Math.min(3, Math.max(0, Math.floor(1.35 - v * 1.6 + u * 0.45 + r() * 1.5)))
        oval(
          X + u * radius,
          Y + v * radius * 0.87,
          s * (0.004 + 0.033 * r()),
          s * 0.014,
          palette[shade],
          r() * PI,
        )
      }
    }
  }
  tree(w * 0.23, h * 0.376, 89 * unit, false)
  tree(w * 0.82, h * 0.4, 108 * unit, true)
  tree(w * 0.052, h * 0.448, 241 * unit, true)
  tree(w * 0.974, h * 0.442, 218 * unit, false)
  for (let i = 0; i < Math.min(90000, w * h * 0.07); i++) {
    const x = r() * w,
      y = meadow(x) + r() * h * 0.66,
      d = (y / h - 0.32) * unit
    const length = (2 + 18 * r()) * d
    stroke(
      x,
      y,
      x + length * (r() - 0.3),
      y - length,
      0.55 + r() * unit,
      r() > 0.46 ? '#f9ee9480' : '#405c4244',
    )
    if (i % 29 === 0) {
      const color = ['#fffad8', '#ffd65b', '#ffb5a6', '#faf5cf'][i % 4]
      oval(x, y - length, 3.6 * d, 2.4 * d, color, r() * 3)
    }
  }
  for (const [u, v] of [
    [0.147, 0.694],
    [0.862, 0.553],
    [0.407, 0.935],
  ]) {
    for (const side of [-1, 1])
      oval(w * u + side * 2.2 * unit, h * v, 3.4 * unit, 6 * unit, '#f78480', side * 0.64)
  }
  // A paper-like tooth across the sky as well as the field.
  const image = c.getImageData(0, 0, canvas.width, canvas.height)
  for (let i = 0; i < image.data.length; i += 4) {
    const noise = (r() - 0.5) * 13
    for (let k = 0; k < 3; k++) image.data[i + k] += noise
  }
  c.putImageData(image, 0, 0)
  return canvas
}
