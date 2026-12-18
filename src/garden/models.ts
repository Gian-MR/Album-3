import { cat, butterfly, pen } from '../animals/shapes'

function pet(kind: 'honey' | 'patch' | 'rabbit') {
  const { oval, line, rand, dot, finish } = pen()
  const bunny = kind === 'rabbit',
    patch = kind === 'patch'
  const cream = 0xffefd7,
    ink = 0x302131,
    rose = 0xe48078
  const fur = bunny ? 0xe7d4bc : patch ? 0xfff8e9 : 0xe19340
  const ear = bunny ? fur : patch ? 0x49323a : 0x9b5228
  const x = bunny ? 0.43 : 0.69,
    y = bunny ? 0.91 : 1.24
  oval(0, [-0.06, bunny ? 0.53 : 0.78, 0], [bunny ? 0.65 : 0.88, 0.44, 0.33], 3900, fur, 0.065)
  if (patch) oval(0, [-0.4, 0.92, 0.13], [0.38, 0.31, 0.29], 1500, ear, 0.045)
  if (bunny) {
    oval(2, [-0.73, 0.55, 0], [0.21, 0.22, 0.19], 800, cream, 0.08)
    oval(0, [-0.29, 0.4, 0.17], [0.4, 0.38, 0.28], 1750, fur, 0.05)
  } else {
    for (let i = 0; i < 1400; i++) {
      const t = rand(),
        a = rand() * 6.28
      const X = -0.72 - 0.69 * t,
        Y = 0.86 + t * t * 0.69 + 0.13 * Math.sin(a),
        Z = Math.cos(a) * 0.12
      dot([X, Y, Z], t > 0.73 ? cream : ear, 2)
      line([X, Y, Z], [X - 0.08, Y - 0.09 * rand(), Z], t > 0.73 ? cream : ear, 2, 1, 0.6)
    }
    oval(0, [0.46, 0.83, 0.1], [0.35, 0.44, 0.32], 1700, cream, 0.06)
    oval(0, [0.49, 1.02, 0.17], [0.36, 0.08, 0.35], 720, 0xb82f3f)
    oval(0, [0.59, 0.91, 0.52], [0.075, 0.087, 0.03], 185, 0xffc342)
  }
  for (let i = 0; i < 4; i++) {
    const X = (i % 2 ? 1 : -1) * (bunny ? 0.32 : 0.54),
      z = i < 2 ? -0.2 : 0.18
    oval(3 + i, [X, bunny ? 0.25 : 0.46, z], [0.145, bunny ? 0.22 : 0.42, 0.13], 930, fur, 0.045)
    oval(3 + i, [X + 0.07, 0.09, z], [0.195, 0.1, 0.15], 540, cream, 0.028)
  }
  oval(1, [x, y, 0.09], [0.43, 0.385, 0.35], 3100, fur, 0.055)
  for (const side of [-1, 1]) {
    if (bunny) {
      for (let i = 0; i < 1700; i++) {
        const t = rand(),
          u = (2 * rand() - 1) * Math.sqrt(4 * t * (1 - t))
        dot(
          [x + side * (0.137 + t * 0.14) + u * 0.119, y + 0.24 + t * 0.72, 0.18],
          Math.abs(u) < 0.57 && t < 0.88 ? 0xf49f9a : cream,
          1,
          0.83 + 0.25 * rand(),
        )
      }
    } else {
      oval(1, [x + side * 0.39, y + 0.013, 0.23], [0.151, 0.331, 0.13], 1360, ear, 0.054)
      if (patch && side < 0) oval(1, [x - 0.14, y + 0.09, 0.35], [0.19, 0.24, 0.089], 670, ear)
    }
    const ex = x + 0.042 + side * 0.166
    oval(1, [ex, y + 0.051, 0.44], [0.061, 0.076, 0.02], 220, ink)
    oval(1, [ex + 0.016, y + 0.079, 0.46], [0.019, 0.022, 0.01], 50, 0xffffff)
    oval(1, [x + 0.056 + side * 0.087, y - 0.124, 0.42], [0.139, 0.105, 0.094], 460, cream, 0.018)
    if (bunny)
      for (let j = 0; j < 3; j++)
        line([x + side * 0.14, y - 0.137, 0.54], [x + side * 0.53, y - 0.09 - j * 0.06, 0.54], cream, 1)
  }
  if (!bunny) oval(1, [x + 0.05, y - 0.247, 0.403], [0.083, 0.125, 0.037], 420, rose)
  oval(
    1,
    [x + 0.055, y - 0.072, 0.53],
    [bunny ? 0.051 : 0.102, bunny ? 0.04 : 0.077, 0.023],
    270,
    bunny ? rose : ink,
  )
  return finish()
}
function bostonTerrier() {
  const { oval, dot, rand, finish } = pen()
  const fur = 0x282328,
    white = 0xfff6e5,
    ink = 0x110e13
  oval(0, [-0.09, 0.78, 0], [0.74, 0.45, 0.36], 3800, fur, 0.03)
  oval(2, [-0.86, 0.85, 0], [0.16, 0.086, 0.09], 360, fur)
  // Keyso's white bib runs under his front legs and along the belly.
  oval(0, [-0.04, 0.485, 0.17], [0.59, 0.165, 0.21], 1550, white, 0.018)
  oval(0, [0.49, 0.79, 0.15], [0.26, 0.48, 0.31], 1800, white, 0.025)
  for (let i = 0; i < 4; i++) {
    const x = i % 2 ? 0.48 : -0.48
    const z = i < 2 ? -0.2 : 0.18
    oval(3 + i, [x, 0.5, z], [0.16, 0.42, 0.14], 960, fur, 0.025)
    oval(3 + i, [x + 0.04, 0.14, z], [0.17, 0.15, 0.13], 600, white)
  }
  oval(1, [0.63, 1.28, 0.1], [0.47, 0.43, 0.38], 3900, fur, 0.026)
  oval(1, [0.68, 1.45, 0.47], [0.086, 0.25, 0.03], 750, white)
  for (const side of [-1, 1]) {
    // One ear folds over halfway up.
    for (let i = 0; i < 1400; i++) {
      const t = rand()
      const u = 2 * rand() - 1
      const fold = side < 0 ? Math.max(0, t - 0.48) : 0
      const x = 0.63 + side * (0.27 + 0.17 * t + fold * 0.2) + u * 0.155 * Math.sqrt(1 - t)
      dot(
        [x, 1.53 + 0.52 * t - 0.81 * fold, 0.2],
        Math.abs(u) < 0.51 && t < 0.86 && !fold ? 0x694347 : fur,
        1,
      )
    }
    const eye = 0.68 + side * 0.218
    oval(1, [eye, 1.32, 0.48], [0.099, 0.106, 0.02], 350, 0x96654a)
    oval(1, [eye, 1.33, 0.5], [0.081, 0.091, 0.02], 300, ink)
    oval(1, [eye - 0.026, 1.36, 0.53], [0.027, 0.027, 0.01], 70, white)
    oval(1, [0.69 + side * 0.125, 1.12, 0.49], [0.18, 0.145, 0.08], 810, white)
  }
  oval(1, [0.69, 1.19, 0.6], [0.134, 0.098, 0.04], 480, ink)
  return finish()
}

function small(bird: boolean) {
  const { oval, line, dot, rand, finish } = pen()
  const dark = 0x322633
  oval(0, [0, 0, 0], [0.73, 0.51, 0.35], 1600, bird ? 0x557689 : 0xffbe27, 0.055)
  if (bird) {
    oval(0, [0.21, -0.095, 0.16], [0.52, 0.41, 0.24], 950, 0xf39348, 0.052)
    oval(0, [0.43, 0.37, 0.08], [0.42, 0.4, 0.33], 1150, 0x42657e, 0.042)
    oval(0, [0.58, 0.42, 0.4], [0.076, 0.079, 0.02], 95, dark)
    oval(0, [0.6, 0.45, 0.43], [0.025, 0.025, 0.01], 28, 0xffffff)
    for (let i = 0; i < 380; i++) {
      const t = rand()
      dot([0.78 + 0.36 * t, 0.29 + (rand() - 0.5) * 0.21 * (1 - t), 0.13], 0xfeb143, 0)
      line([-0.46, 0, 0], [-1.18, rand() * 0.24 + 0.14, 0], 0x344759, 0, 1, 0.32)
    }
    for (const dx of [-0.18, 0.18]) {
      line([dx, -0.35, 0], [dx, -0.7, 0], dark, 0)
      line([dx, -0.7, 0], [dx + 0.17, -0.7, 0], dark, 0)
    }
  } else {
    oval(0, [0.61, 0.04, 0.07], [0.34, 0.36, 0.32], 490, dark, 0.05)
    for (const dx of [-0.4, 0.07]) oval(0, [dx, 0, 0.05], [0.13, 0.5, 0.36], 580, dark)
    oval(0, [0.73, 0.16, 0.4], [0.067, 0.057, 0.02], 50, 0xffffff)
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 800; i++) {
      const t = rand(),
        u = (rand() - 0.5) * Math.sin(Math.PI * t)
      const p: [number, number, number] = [-t * 0.83 + u * 0.48, 0.11 + t * 0.78 + u * 0.55, side * 0.43]
      dot(p, bird ? (i % 3 ? 0x507d98 : 0x9cc3c9) : 0xfff5de, side, 1, bird ? 1 : 0.38)
      if (i % 12 === 0) line([0, 0.09, side * 0.35], p, bird ? 0x344564 : 0xfffdf1, side, 1, 0.29)
    }
  }
  return finish()
}
export const models = {
  tuxedo: () => cat('tuxedo'),
  keyso: bostonTerrier,
  black: () => cat('black'),
  orange: () => cat('orange'),
  white: () => cat('white'),
  honey: () => pet('honey'),
  patch: () => pet('patch'),
  rabbit: () => pet('rabbit'),
  monarch: () => butterfly('monarch'),
  blue: () => butterfly('blue'),
  lilac: () => butterfly('lilac'),
  bee: () => small(false),
  bird: () => small(true),
}
export type Model = keyof typeof models
