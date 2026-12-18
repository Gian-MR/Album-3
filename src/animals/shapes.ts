// Coordinates are in the animal's local frame. Each sample carries its
// articulated part so a filament and the surface beneath it move together.
export const coats = { black: 'Black', orange: 'Orange tabby', white: 'White' }
export const wings = { monarch: 'Monarch', blue: 'Blue morpho', lilac: 'Lilac swallowtail' }
export type Coat = keyof typeof coats
export type Wing = keyof typeof wings
export type Animals = { cat: Coat | 'cycle' | 'none'; butterfly: Wing | 'mixed' | 'none' }
export const defaults: Animals = { cat: 'cycle', butterfly: 'mixed' }

type P = [number, number, number]
const { sin, cos, PI, abs, sqrt } = Math
const tau = PI * 2
export function pen(coat?: Coat, shadow = 0, glint = 0xffedc6) {
  let seed = 3267
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const dots: number[] = [],
    lines: number[] = []
  function vertex(
    buffer: number[],
    point: P,
    color: number,
    part: number,
    light: number,
    alpha: number,
  ) {
    buffer.push(
      ...point,
      part,
      (((color >> 16) & 255) * light) / 255,
      (((color >> 8) & 255) * light) / 255,
      ((color & 255) * light) / 255,
      alpha,
    )
  }
  function line(a: P, b: P, c: number, id: number, bright = 1, opacity = 1) {
    vertex(lines, a, c, id, bright, opacity)
    vertex(lines, b, c, id, bright, opacity)
  }
  function dot(a: P, c: number, id: number, bright = 1, opacity = 1) {
    vertex(dots, a, c, id, bright, opacity)
  }
  function finish() {
    return { dots: new Float32Array(dots), lines: new Float32Array(lines) }
  }
  // Part 0 is the torso, 1 the head, 2 the tail and 3–6 the legs.
  function oval(
    id: number,
    [x, y, z]: P,
    [w, h, d]: P,
    n: number,
    color: number,
    hair = 0,
    stripes = 0,
  ) {
    for (let i = 0; i < n; i++) {
      const a = tau * rand(),
        v = 2 * rand() - 1,
        r = sqrt(1 - v * v),
        u = r * cos(a),
        k = r * sin(a)
      const p: P = [x + w * u, y + h * v, z + d * k]
      const light = (0.81 + 0.18 * v - 0.09 * u + 0.13 * k + rand() * 0.16) * (z < 0 ? 0.74 : 1)
      const striped =
        coat === 'orange' && stripes && v > -0.15 && cos(stripes * u + v * v * 2) > 0.69 - v * 0.24
      dot(p, striped ? shadow : color, id, light)
      if (hair && i % 3 === 0) {
        const f = hair * (0.4 + rand())
        line(
          p,
          [p[0] + f * (u - 0.29), p[1] + f * (v - 0.27), p[2] + k * f],
          rand() < 0.18 ? glint : striped ? shadow : color,
          id,
          light,
          0.62,
        )
      }
    }
  }
  return { rand, dot, line, oval, finish }
}
export function cat(coat: Coat | 'tuxedo') {
  const [fur, shadow, glint, muzzle, iris] = {
    tuxedo: [0x25232d, 0x171223, 0x9994a0, 0xfff7ea, 0xd0b575],
    black: [0x353043, 0x171223, 0xa49bb7, 0x696077, 0xf5cf68],
    orange: [0xf19a43, 0xa84c24, 0xffdea5, 0xffe4bc, 0x92bf81],
    white: [0xfffaf4, 0xc3abb1, 0xfffefa, 0xf4e3db, 0x62bad2],
  }[coat]
  const { dot, line, oval, rand, finish } = pen(coat === 'tuxedo' ? 'black' : coat, shadow, glint)
  oval(0, [-0.07, 0.82, 0], [0.83, 0.38, 0.34], 4200, fur, 0.06, 17)
  oval(0, [0.48, 0.91, 0.02], [0.34, 0.4, 0.33], 1450, fur, 0.055)
  for (let i = 0; i < 4; i++) {
    const x = i % 2 === 0 ? -0.56 : 0.48,
      z = i < 2 ? -0.19 : 0.18
    oval(3 + i, [x, 0.65, z], [i % 2 === 0 ? 0.25 : 0.17, 0.4, 0.155], 820, fur, 0.035)
    oval(3 + i, [x, 0.32, z], [0.099, 0.27, 0.095], 460, fur, 0.025)
    oval(
      3 + i,
      [x + 0.05, 0.085, z],
      [0.152, 0.082, 0.117],
      440,
      coat === 'orange' || coat === 'tuxedo' ? muzzle : fur,
      0.02,
    )
  }
  if (coat === 'tuxedo') oval(0, [0.63, 0.86, 0.31], [0.19, 0.31, 0.09], 980, muzzle, 0.025)
  // Curved tail, tapered and curled at the tip.
  for (let i = 0; i < 2400; i++) {
    const t = rand(),
      a = rand() * tau
    const x = -0.71 - 0.56 * sin(t * 2.54) - 0.1 * t,
      y = 0.92 + 1.08 * t + 0.053 * sin(6 * t)
    const nx = -1.08 - 0.318 * cos(6 * t),
      ny = -1.42 * cos(2.54 * t) - 0.1
    const r = 0.115 * sqrt(Math.min(1, (1 - t) * 18)) * (1 - 0.24 * t)
    const s = (r * cos(a)) / Math.hypot(nx, ny)
    const p: P = [x + nx * s, y + ny * s, r * sin(a)]
    const c = coat === 'orange' && sin(30 * t) > 0.3 ? shadow : fur
    dot(p, c, 2, 0.91 + 0.15 * sin(a))
    if (i % 3 === 0)
      line(p, [p[0] + nx * s * 0.35, p[1] + ny * s * 0.35 + 0.016, p[2] * 1.32], c, 2, 1.15, 0.66)
  }
  oval(1, [0.69, 1.27, 0.09], [0.394, 0.36, 0.377], 2850, fur, 0.044, 12)
  if (coat === 'tuxedo') oval(1, [0.754, 1.35, 0.46], [0.047, 0.181, 0.02], 410, muzzle)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 600; i++) {
      const v = rand(),
        u = (rand() - 0.5) * (1 - v),
        inside = abs(u) < 0.29 * (1 - v) && v < 0.78 && v > 0.1
      dot(
        [0.69 + side * (0.202 + 0.131 * v) + 0.32 * u, 1.466 + v * 0.38, 0.278 - v * 0.21],
        inside ? 0xeb9b9f : fur,
        1,
        0.84 + 0.28 * rand(),
      )
    }
    const ex = 0.754 + 0.17 * side
    oval(1, [ex, 1.295, 0.426], [0.079, 0.084, 0.033], 300, 0x2e1c24)
    oval(1, [ex, 1.295, 0.456], [0.066, 0.066, 0.019], 240, iris)
    oval(1, [ex + 0.01, 1.295, 0.479], [0.029, 0.056, 0.008], 130, 0x130f21)
    oval(1, [ex - 0.017, 1.327, 0.49], [0.018, 0.018, 0.006], 35, 0xffffff)
    oval(1, [0.778 + 0.08 * side, 1.117, 0.409], [0.11, 0.084, 0.071], 285, muzzle, 0.012)
    for (let i = 0; i < 3; i++) {
      const y = 1.13 - 0.028 * i
      line(
        [0.78 + side * 0.1, y, 0.49],
        [0.78 + side * (0.49 - 0.03 * i), y + 0.068 - i * 0.064, 0.5],
        coat === 'white' ? shadow : 0xffedcd,
        1,
        1,
        0.84,
      )
    }
  }
  oval(1, [0.78, 1.176, 0.493], [0.044, 0.031, 0.019], 110, coat === 'tuxedo' ? shadow : 0xd67181)
  // Ground the paws with a soft scatter of translucent points.
  for (let i = 0; i < 1350; i++) {
    const u = rand() * 2 - 1,
      v = rand() * 2 - 1
    const density = Math.max(0, 1 - u * u - v * v)
    if (density > 0) dot([u * 1.05, v * 0.12, -0.42], 0x43252b, -1, 1, 0.17 * density)
  }
  return finish()
}

export function butterfly(kind: Wing) {
  const { dot, line, rand, finish } = pen()
  const [inner, outer, edge, spot] = {
    monarch: [0xffcc51, 0xec632a, 0x271b30, 0xfff9dc],
    blue: [0x91f6ff, 0x2450d6, 0x101633, 0xdafaff],
    lilac: [0xffccd9, 0xab59c8, 0x3c214e, 0xffd370],
  }[kind]
  for (const side of [-1, 1]) {
    for (const hind of [true, false]) {
      function point(t: number, r: number): P {
        const a = hind ? -1.51 + t * 1.57 : -0.17 + 1.52 * t
        let size = hind ? 0.52 + 0.28 * sin(PI * t) : 0.71 + 0.54 * sin(PI * t) ** 0.8
        if (kind === 'lilac' && hind) size += 0.45 * Math.exp(-((t - 0.25) ** 2) / 0.002)
        size *= 1 + 0.032 * sin(14 * PI * t)
        return [
          side * (0.034 + cos(a) * size * r),
          sin(a) * size * r + (hind ? -0.12 : 0.08),
          0.14 * r * r + (hind ? -0.06 : 0) + 0.02 * sin(14 * PI * t) * r,
        ]
      }
      for (let i = 0; i < 2350; i++) {
        const t = rand(),
          r = sqrt(rand()),
          vein = abs(sin(t * 7 * PI))
        const marked = r > 0.82 && r < 0.94 && vein > 0.79 && abs(r - 0.88) < 0.045 * vein
        const dark = r > 0.78 + 0.063 * vein || vein < 0.094
        const c = marked ? spot : dark ? edge : rand() < r ? outer : inner
        const p = point(t, r)
        dot(p, c, side, 0.8 + rand() * 0.37)
        if (i % 3 === 0) line(p, point(t, r * 0.91), c, side, 1, 0.54)
      }
      for (let i = 1; i <= 105; i++) line(point((i - 1) / 105, 1), point(i / 105, 1), edge, side)
      for (let i = 0; i <= 7; i++) line(point(i / 7, 0), point(i / 7, 1), edge, side)
    }
    line([0, 0.35, 0], [side * 0.18, 0.73, 0.07], edge, 0)
  }
  for (let i = 0; i < 460; i++) {
    const y = rand() - 0.5
    dot([(rand() - 0.5) * 0.138 * sqrt(1 - 4 * y * y), y, 0.08], edge, 0, 1 + rand() * 0.6)
  }
  return finish()
}
