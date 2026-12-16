import { MathUtils } from 'three'
const { damp, smoothstep, clamp } = MathUtils

export function newWalk() {
  return {
    lap: 0,
    distance: 0,
    speed: 1.42,
    phase: 0,
    time: 0,
    play: 0,
    stopped: false,
    committed: false,
  }
}

// One timeline drives the paws, the jump and the butterfly's evasive turn.
// Distances are measured in cat-sized units to keep the gait stable on phones.
export function advanceWalk(
  walk: ReturnType<typeof newWalk>,
  width: number,
  height: number,
  dt: number,
  active: boolean,
  still: boolean,
  canChase: boolean,
) {
  const scale = Math.min(48, Math.max(24, width * 0.038), height * 0.066)
  const range = width / scale + 4
  if (still) dt = 0
  if (active && walk.stopped) {
    walk.stopped = false
    walk.distance = 0
    walk.lap++
    walk.time = 0
  }
  if (!walk.stopped) walk.time += dt
  const chaseStart = 1.55 + (walk.lap % 3) * 0.59
  const t = walk.time - chaseStart
  const step = (a: number, b: number) => smoothstep(t, a, b)
  // Do not initiate a new jump on the way out. Keep one already in
  // flight until the paws have landed and the compression has unwound.
  if (t < 2.08 || t >= 3.6) walk.committed = false
  else if (active && canChase && !still && t < 2.34) walk.committed = true
  const engaged = canChase && !still && (active || walk.committed)
  const run = engaged ? step(1, 1.8) * (1 - step(2.85, 3.65)) : 0
  const pace = active ? 1.42 + run * 1.68 : Math.max(3.6, range / 5)
  walk.speed = damp(walk.speed, pace, active ? 7 : 3.2, dt)
  if (!walk.stopped) walk.distance += (dt * walk.speed) / range
  if (walk.distance >= 1) {
    if (!active) walk.stopped = true
    else {
      walk.lap++
      walk.distance -= 1
      walk.time = 0
    }
  }
  const facing = walk.lap % 2 === 0 ? 1 : -1
  const x = still ? 0.21 * width : walk.distance * width + scale * (4 * walk.distance - 1.15)
  const ground = height - (width < 660 && height > width * 1.55 ? 98 : 8)
  const air = clamp((t - 2.34) / 0.88, 0, 1)
  const jump = engaged && walk.committed ? 4 * air * (1 - air) : 0
  const crouch = engaged
    ? step(2.08, 2.25) * (1 - step(2.25, 2.34)) + 0.8 * step(3.21, 3.3) * (1 - step(3.3, 3.6))
    : 0
  walk.phase += dt * Math.min(walk.speed * 4.95, 14) * (1 - jump)
  walk.play = damp(walk.play, active ? 1 : 0, 3, dt)
  return {
    x: facing === 1 ? x : width - x,
    ground,
    scale,
    facing,
    jump,
    crouch,
    lap: walk.lap,
    phase: walk.phase,
    visible: !walk.stopped,
    focus: engaged ? step(0.7, 1.7) * (1 - step(2.95, 3.58)) : 0,
    lure: canChase && !still ? step(0, 1.86) * (1 - step(3.05, 4.7)) * walk.play : 0,
    dodge: step(2.66, 3.59),
    time: t,
  }
}
