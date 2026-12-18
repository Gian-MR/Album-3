import type { Model } from './models'
import { random } from './landscape'
const { sin, cos, PI, min, max } = Math
export function ease(t: number) {
  const u = min(1, max(0, t))
  return u * u * (3 - 2 * u)
}
export type Plant = { x: number; y: number; s: number; lily: boolean; lean: number; front: boolean }
export function layout(w: number, h: number) {
  const compact = w < 740 || h < 490
  const unit = min(w / 1050, h / 740, 1.7)
  const size = compact ? min(w / 585, h / 690) : unit
  const r = random(203)
  const plants: Plant[] = []
  function plant(x: number, y: number, s: number, lily: boolean, front = false) {
    plants.push({ x: x * w, y: y * h, s: s * size, lily, lean: r() * 0.62 - 0.31, front })
  }
  // Leave a low, open middle for the animals, with taller flowers along both edges.
  for (let i = 0; i < (compact ? 38 : 76); i++) {
    const x = r()
    if (Math.abs(x - 0.51) < 0.07) continue
    plant(x, 0.437 + r() * 0.072, (8 + r() * 16) * (compact ? 0.8 : 1), r() < 0.32)
  }
  for (const side of [0, 1]) {
    for (let i = 0; i < (compact ? 12 : 25); i++) {
      const t = r()
      plant(
        Math.abs(side - r() * (0.205 - 0.13 * t)),
        0.49 + 0.48 * t,
        (20 + r() * 29) * (1 + t * 0.34),
        r() < 0.37 + t * 0.34,
      )
    }
    for (let i = 0; i < (compact ? 6 : 13); i++)
      plant(Math.abs(side - r() * 0.31), 1.017 + r() * 0.136, 30 + r() * 33, r() < 0.59, true)
    plant(Math.abs(side - 0.073), 1.052, 68, side === 0, true)
    plant(Math.abs(side - 0.19), 1.092, 54, side === 1, true)
  }
  plants.sort((a, b) => a.y - b.y)
  const sunflowers = plants.filter((p) => !p.lily)
  function resident(model: Model, x: number, y: number, s: number) {
    const land = ['white', 'orange', 'black', 'honey', 'patch', 'rabbit', 'tuxedo', 'keyso'].includes(
      model,
    )
    const dog = model === 'keyso' || model === 'patch' || model === 'honey'
    return {
      model,
      name: model === 'keyso' ? 'Keyso' : model === 'tuxedo' ? 'Maiky' : '',
      land,
      dog,
      x: w * x,
      y: h * y,
      s: s * size,
      homeX: x * w,
      homeY: y * h,
      facing: x > 0.5 ? -1 : 1,
      phase: 0,
      rest: 0,
      roll: 0,
      hop: 0,
      angle: 0,
      focus: 0,
      seed: r() * 30,
      reaction: 0,
      goal: null as null | { x: number; y: number; until: number },
    }
  }
  const pets = [
    resident('orange', 0.36, 0.81, 49),
    resident('honey', 0.62, 0.71, 50),
    resident('black', 0.21, 0.625, 35),
    resident('rabbit', 0.68, 0.896, 39),
  ]
  if (!compact) pets.push(resident('white', 0.76, 0.55, 30), resident('patch', 0.44, 0.537, 31))
  pets.push(
    resident('tuxedo', compact ? 0.43 : 0.39, compact ? 0.57 : 0.665, 41),
    resident('keyso', compact ? 0.77 : 0.54, compact ? 0.565 : 0.845, 45),
  )
  const previous = pets.map(({ x, y }) => ({ x, y, turnTime: 0 }))
  const birds = Array.from({ length: compact ? 1 : 2 }, (_, i) =>
    resident('bird', 0.34 + i * 0.3, 0.59 + i * 0.22, 18 + r() * 7),
  )
  const flying = Array.from({ length: compact ? 5 : 9 }, (_, i) => {
    const bee = i < (compact ? 2 : 3)
    return resident(
      bee ? 'bee' : (['monarch', 'blue', 'lilac'] as const)[i % 3],
      r(),
      0.16 + 0.66 * r(),
      bee ? 8 + r() * 4 : 13 + r() * 11,
    )
  })
  const animals = [...pets, ...birds, ...flying]
  const named = pets.filter((pet) => pet.name)
  function petAt(x: number, y: number) {
    let hit
    for (const pet of named) {
      const dx = ((x - pet.x) * pet.facing) / pet.s
      const dy = (pet.y - y) / pet.s - pet.hop
      const head = dx > 0.14 && dx < 1.2 && dy > 0.8 - 0.68 * pet.rest && dy < 2.1 - 0.68 * pet.rest
      const body = Math.abs(dx) < 0.93 && dy > -0.05 && dy < 1.28 - 0.44 * pet.rest
      const tail = pet.model === 'tuxedo' && dx > -1.55 && dx < -0.85 && dy > 0.4 && dy < 2.1 - pet.rest
      if ((head || body || tail) && (!hit || pet.y > hit.y)) hit = pet
    }
    return hit
  }
  function tap(x: number, y: number, time: number) {
    const pet = petAt(x, y)
    if (pet) {
      pet.reaction = time + 2
      return
    }
    let best = Infinity,
      hit
    for (const a of animals) {
      const dist = Math.hypot(a.x - x, a.y - (a.land ? a.s * 0.8 : 0) - y) / Math.max(16, a.s)
      if (dist < 1.32 && dist < best) {
        best = dist
        hit = a
      }
    }
    if (hit) {
      hit.reaction = time + 2
      return
    }
    if (y < h * 0.4) return
    const nearest = [...pets].sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))
    nearest.slice(0, 2).forEach((a, i) => {
      a.goal = {
        x: max(0.12 * w, min(0.88 * w, x + (i ? 1 : -1) * a.s * 1.25)),
        y: max(0.47 * h, min(0.94 * h, y)),
        until: time + 10,
      }
    })
  }
  function advance(t: number, dt: number) {
    // Slow the meadow residents independently of taps and the insects' flight paths.
    const meadowTime = t * 0.32
    const chase = compact ? 0 : ease((sin(meadowTime * 0.26) - 0.62) * 4)
    const pounce = ease((sin(meadowTime * 0.37) - 0.84) * 7)
    pets.forEach((a, i) => {
      previous[i].x = a.x
      previous[i].y = a.y
      const bunny = a.model === 'rabbit'
      const clock = meadowTime * (0.83 + 0.185 * sin(a.seed)) + a.seed
      const rest =
        i === 0 ? ease(1.8 + 2 * cos(meadowTime * 0.29)) : ease(2.8 * sin(clock * 0.35) + 0.12)
      const alert = ease((a.reaction - t) * 2)
      if (a.goal && a.goal.until < t) a.goal = null
      const playing = a.dog ? chase : 0
      const leap = a.model === 'black' ? pounce : 0
      const sleep = rest * (1 - leap) * (1 - alert) * (1 - playing) * (a.goal ? 0 : 1)
      a.rest += (sleep - a.rest) * (dt ? 1 - Math.exp(-2 * dt) : 1)
      a.focus = leap + alert - a.rest * 0.95 - (a.dog || bunny ? 0.75 * max(0, sin(clock * 2)) : 0)
      const loop = meadowTime * 1.35 + (a.model === 'honey' ? 0 : a.model === 'keyso' ? 0.81 : -0.81)
      const walkClock = bunny ? clock : 2 * clock - a.seed
      const tx =
        a.goal?.x ??
        (a.homeX + sin(walkClock * 0.52) * 0.105 * w) * (1 - playing) +
          playing * w * (0.53 + 0.22 * cos(loop))
      const ty =
        a.goal?.y ??
        (a.homeY + 0.031 * h * sin(walkClock * 0.64)) * (1 - playing) +
          playing * h * (0.647 + 0.095 * sin(loop))
      const dx = tx - a.x,
        dy = ty - a.y,
        dist = Math.hypot(dx, dy)
      const pace = bunny ? (a.goal ? 1.25 : 0.4) : a.goal ? 2 : 0.82 + playing * 1.15
      const speed = (1 - a.rest) * (1 - alert) * pace * a.s
      const step = min(dist, speed * dt) * (bunny ? max(0, sin(clock * 7)) * 2 : 1)
      if (step > 0.001) {
        a.x += (dx * step) / dist
        a.y += (dy * step) / dist
      }
      a.hop = bunny
        ? max(0, sin(clock * 7)) * 0.23 * (1 - a.rest)
        : leap * 0.22 + alert * 0.16 * max(0, sin(((a.reaction - t) * PI) / 2))
      a.roll = i === 0 ? 2 * PI * ease((((meadowTime + 8) % 43) - 29) / 2.2) : 0
    })
    // Ease apart when two walkers choose the same patch of grass.
    pets.forEach((a, i) => {
      for (let j = 0; j < i; j++) {
        const b = pets[j],
          dx = a.x - b.x,
          dy = (a.y - b.y) * 1.5
        const d = Math.hypot(dx, dy)
        if (d === 0) continue
        const shift = (max(0, (a.s + b.s) * 1.12 - d) * min(0.5, dt * 5)) / d
        a.x += dx * shift
        b.x -= dx * shift
        a.y += dy * shift * 0.6
        b.y -= dy * shift * 0.6
      }
    })
    // A moving target can reverse within a single step. Include separation
    // in the final stride so the feet and facing follow the rendered motion.
    pets.forEach((a, i) => {
      const prev = previous[i]
      const dx = a.x - prev.x
      // Pause horizontally on a reversal. Only turn for a sustained change
      // of direction, so tiny corrections between neighbors cannot cause flicker.
      if (dx * a.facing < 0) {
        prev.turnTime += dt
        if (prev.turnTime < 0.2) a.x = prev.x
        else {
          a.facing = Math.sign(dx)
          prev.turnTime = 0
        }
      } else prev.turnTime = 0
      a.phase += (Math.hypot(a.x - prev.x, a.y - prev.y) / a.s) * 3.5
    })
    birds.forEach((a, i) => {
      const u = (meadowTime + a.seed) % 18
      const lift = ease(u - 9) * ease(16 - u)
      a.x = a.homeX + sin(meadowTime * 0.8 + i) * 0.07 * w + sin((u - 9) * 0.95) * w * 0.21 * lift
      a.y =
        a.homeY -
        h * 0.34 * lift -
        a.s * (0.36 * max(0, sin(6 * meadowTime + i)) + ease(a.reaction - t) * 2)
      a.facing = Math.sign(cos(meadowTime * 0.8 + i) * (1 - lift) + lift * cos((u - 9) * 0.95)) || 1
      a.phase = meadowTime * 15 + i
      a.focus = lift
    })
    flying.forEach((a, i) => {
      const bee = a.model === 'bee'
      const clock = t * (bee ? 0.2 : 0.14) + a.seed
      const prevX = a.x,
        prevY = a.y
      const beds = bee ? sunflowers : plants
      const plant = beds[(i * 17 + Math.floor(clock / (PI * 2)) * 7) % beds.length]
      const land = ease((-cos(clock) + 0.1) / 0.88)
      const nose = i === flying.length - 1 ? pets[0].rest * ease((cos(t * 0.4 - 2) - 0.83) * 7) : 0
      const targetX = plant.x + plant.lean * 2.5 * plant.s
      const targetY = plant.y - plant.s * 2.5
      const airX = w * (0.5 + 0.403 * sin(clock * 0.78) + 0.039 * cos(2.9 * clock))
      const airY = h * (0.436 + 0.26 * cos(clock * 1.3) + 0.055 * sin(4 * clock))
      const flight = 1 - land
      a.x =
        (airX * flight + targetX * land) * (1 - nose) +
        nose * (pets[0].x + 0.8 * pets[0].s * pets[0].facing)
      a.y =
        (airY * flight + targetY * land) * (1 - nose) +
        nose * (pets[0].y - 0.82 * pets[0].s) -
        ease(a.reaction - t) * a.s * 3
      if (i === flying.length - 2) {
        const cat = pets[2]
        a.x += (cat.x + cat.facing * cat.s * 1.2 - a.x) * pounce
        a.y += (cat.y - cat.s * (2.2 + 0.15 * sin(meadowTime * 5)) - a.y) * pounce
      }
      // Limit sudden dashes when a flower or curious cat is across the field.
      if (dt > 0) {
        const dx = a.x - prevX,
          dy = a.y - prevY
        const limit = dt * Math.hypot(w, h) * (bee ? 0.15 : 0.11)
        const distance = Math.hypot(dx, dy)
        if (distance > limit) {
          a.x = prevX + (dx * limit) / distance
          a.y = prevY + (dy * limit) / distance
        }
      }
      a.phase += dt * (bee ? 21 : 7 + sin(i) * 1.5) * (1 - 0.89 * max(land, nose))
      a.angle = 0.56 * sin(clock * 2) + 0.6 * nose
      a.facing = cos(clock * 0.78) > 0 ? 1 : -1
    })
  }
  advance(0, 0)
  return { animals, plants, advance, tap, petAt, size, compact }
}
export type Life = ReturnType<typeof layout>
