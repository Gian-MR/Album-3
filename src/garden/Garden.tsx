import { petNames } from './petNames'
import { useRef, useEffect, useLayoutEffect, useState, useMemo, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as T from 'three'
import { vertex } from '../animals/Animals'
import { animalSprite } from './sprites'
import { loadFlower } from '../flowers/load'
import { type Model } from './models'
import { layout, ease } from './life'
import { field, overlay } from './field'

const wings = `
attribute float part;
varying vec2 tex;
uniform vec2 origin,scale;
uniform float diameter,phase,opacity,focus,facing;
varying vec4 vC;
void main(){
 vec3 p=position;
 if(part!=0.){
   #ifdef BIRD
   float flap=mix(-.4,cos(phase),focus);
   #else
   float flap=.56+.44*sin(phase);
   #endif
   p.y=.1+(p.y-.1)*flap;
 }
 p.x*=facing;
 gl_Position=vec4(origin+p.xy*scale,0.,1.);
 gl_PointSize=diameter;
 tex=uv;
}`
const spriteFragment = `
varying vec2 tex;
uniform sampler2D atlas;
uniform float opacity;
uniform vec3 light;
void main(){
 vec4 c=texture2D(atlas,tex);
 gl_FragColor=vec4(c.rgb*mix(vec3(1.),light,.63),c.a)*opacity;
}`
const shade = `
uniform vec2 floorPos,scale;
varying vec2 tex;
void main(){
 tex=position.xy;
 gl_Position=vec4(floorPos+position.xy*scale*vec2(1.62,.29),0.,1.);
}`
const shadeFragment = `
uniform float opacity;
varying vec2 tex;
void main(){
 gl_FragColor=vec4(.12,.135,.068,.47*(1.-smoothstep(.0,1.,length(tex)))*opacity);
}`
function createGarden(
  w: number,
  h: number,
  dpr: number,
  data: Float32Array[][],
  cache: Map<Model, ReturnType<typeof animalSprite>>,
) {
  const group = new T.Group()
  group.renderOrder = 100
  const life = layout(w, h)
  const { shared, maps, update } = field(group, w, h, life, data, dpr)
  const plane = new T.PlaneGeometry(2, 2)
  const visitors = life.animals.map((a, i) => {
    if (!cache.has(a.model)) {
      const sprite = animalSprite(a.model, a.land)
      cache.set(a.model, sprite)
    }
    const { geometry, map } = cache.get(a.model)!
    const bird = a.model === 'bird',
      small = bird || a.model === 'bee'
    const u = {
      atlas: { value: map },
      light: shared.light,
      origin: { value: new T.Vector2() },
      floorPos: { value: new T.Vector2() },
      scale: { value: new T.Vector2((2 * a.s) / w, (2 * a.s) / h) },
      facing: { value: 1 },
      phase: { value: 0 },
      diameter: { value: dpr * Math.max(1.03, a.s * (a.land ? 0.036 : 0.052)) },
      angle: { value: 0 },
      opacity: { value: 1 },
      jump: { value: 0 },
      crouch: { value: 0 },
      focus: { value: 0 },
      wag: { value: 0 },
      restPose: { value: 0 },
      roll: { value: 0 },
    }
    const mat = new T.ShaderMaterial({
      ...overlay,
      uniforms: u,
      defines: { GARDEN: 1, ...(a.land ? { CAT: 1 } : bird ? { BIRD: 1 } : {}) },
      vertexShader: small ? wings : vertex,
      fragmentShader: spriteFragment,
      premultipliedAlpha: true,
      side: T.DoubleSide,
      forceSinglePass: true,
    })
    const body = new T.Mesh(geometry, mat)
    group.add(body)
    let shadow: T.Mesh | undefined
    if (a.land) {
      shadow = new T.Mesh(
        plane,
        new T.ShaderMaterial({
          ...overlay,
          uniforms: u,
          vertexShader: shade,
          fragmentShader: shadeFragment,
        }),
      )
      shadow.renderOrder = 9
      group.add(shadow)
    }
    return (t: number, p: number) => {
      const show = ease((p - 0.49 - (i % 6) * 0.042) / 0.3)
      const margin = a.s * 2.6
      body.visible = show > 0 && a.x > -margin && a.x < w + margin && a.y > -margin && a.y < h + margin
      if (shadow) shadow.visible = body.visible && a.y < h + a.s * 0.3
      if (!body.visible) return
      const y = a.y - a.s * a.hop
      u.origin.value.set((2 * a.x) / w - 1, 1 - (2 * (y + (1 - show) * a.s * 0.68)) / h)
      u.floorPos.value.set((2 * a.x) / w - 1, 1 - (2 * a.y) / h)
      u.opacity.value = show
      u.facing.value = a.facing
      u.phase.value = a.phase + a.seed + 0.09 * Math.sin(t * 0.9 + a.seed)
      u.angle.value = a.angle
      u.focus.value = a.focus
      u.wag.value = a.dog ? (0.25 - a.rest * 0.2) * Math.sin(t * 3 + i) : 0
      u.restPose.value = a.rest
      u.roll.value = a.roll
      body.renderOrder = a.land ? 10 + (50 * y) / h : 90 + i * 0.25
    }
  })
  group.children.forEach((obj) => {
    obj.frustumCulled = false
    obj.raycast = () => {}
  })
  let time = 0
  return {
    group,
    life,
    shared,
    tap: (x: number, y: number) => life.tap(x, y, time),
    frame(dt: number, p: number, limit: number) {
      update(p, limit)
      time += dt
      shared.time.value = time * 0.5
      shared.progress.value = p
      shared.fade.value = ease((p - 0.08) / 0.41)
      life.advance(time, dt)
      for (const update of visitors) update(time, p)
    },
    dispose() {
      maps.forEach((map) => map.dispose())
      const resources = new Set<T.Material | T.BufferGeometry>()
      for (const obj of group.children) {
        if (obj instanceof T.Mesh || obj instanceof T.Points || obj instanceof T.LineSegments) {
          if (!obj.geometry.hasAttribute('part')) resources.add(obj.geometry)
          resources.add(obj.material)
        }
      }
      resources.forEach((r) => r.dispose())
    },
  }
}
type Props = {
  onResolution: (dpr: number) => void
  active: boolean
  reduce: boolean
  progress: RefObject<number>
  onNightChange: (night: boolean) => void
  onSettled: (visible: boolean) => void
}
export default function Garden(props: Props) {
  const [data, setData] = useState<Float32Array[][]>()
  useEffect(() => {
    let alive = true
    Promise.all([loadFlower('garden-sunflower'), loadFlower('garden-lily')]).then((result) => {
      if (alive) setData(result)
    })
    return () => {
      alive = false
    }
  }, [])
  return data ? <Meadow {...props} data={data} /> : null
}
function Meadow({
  onResolution,
  active,
  reduce,
  progress,
  onSettled,
  onNightChange,
  data,
}: Props & { data: Float32Array[][] }) {
  const { width, height } = useThree((s) => s.size)
  const gl = useThree((s) => s.gl)
  const invalidate = useThree((s) => s.invalidate)
  const sprites = useMemo(() => new Map<Model, ReturnType<typeof animalSprite>>(), [])
  useLayoutEffect(
    () => () => {
      for (const sprite of sprites.values()) {
        sprite.geometry.dispose()
        sprite.map.dispose()
      }
      sprites.clear()
    },
    [sprites],
  )
  const [world, setWorld] = useState<ReturnType<typeof createGarden>>()
  const [dimensions, setDimensions] = useState({ width, height })
  const [quality, setQuality] = useState(1)
  // Normal screens coast at 30 fps. Promote only sustained high-refresh
  // displays and reduce the workload when the browser misses its budget.
  const rate = [24, 30, 60][quality]
  const settled = useThree((s) => s.frameloop === 'demand')
  useEffect(() => {
    const timer = setTimeout(() => setDimensions({ width, height }), 180)
    return () => clearTimeout(timer)
  }, [width, height])
  useLayoutEffect(() => {
    const scene = createGarden(dimensions.width, dimensions.height, gl.getPixelRatio(), data, sprites)
    setWorld(scene)
    return () => scene.dispose()
  }, [dimensions.width, dimensions.height, gl, data, sprites])
  useLayoutEffect(() => {
    onResolution([1, 1.25, 1.5][quality])
  }, [quality, onResolution])
  useEffect(() => {
    if (!active || reduce || !world || !settled) return
    let id = 0,
      last = 0,
      slow = 0,
      fast = 0
    function tick(now: number) {
      if (last) {
        const ms = now - last
        slow = ms > 42 ? slow + 1 : Math.max(0, slow - 1)
        fast = ms < 13 ? fast + 1 : 0
        if (slow >= 12 && quality > 0) setQuality(quality - 1)
        if (fast === 180 && quality === 1) setQuality(2)
      }
      last = now
      if (now >= next - 4) {
        invalidate()
        next = (next === 0 || now - next > 1000 / rate ? now : next) + 1000 / rate
      }
      id = requestAnimationFrame(tick)
    }
    let next = 0
    function visibility() {
      cancelAnimationFrame(id)
      last = next = 0
      if (!document.hidden) id = requestAnimationFrame(tick)
    }
    visibility()
    document.addEventListener('visibilitychange', visibility)
    return () => {
      cancelAnimationFrame(id)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [world, active, reduce, rate, invalidate, quality, settled])
  useEffect(() => {
    if (!world || !active || reduce) return
    const canvas = gl.domElement
    const pointer = world.shared.cursor.value
    function move(e: PointerEvent) {
      const box = canvas.getBoundingClientRect()
      pointer.set(e.clientX - box.left, e.clientY - box.top)
    }
    function leave() {
      pointer.set(-500, -500)
    }
    function tap(e: PointerEvent) {
      move(e)
      world?.tap(pointer.x, pointer.y)
    }
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerdown', tap)
    canvas.addEventListener('pointerleave', leave)
    return () => {
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerdown', tap)
      canvas.removeEventListener('pointerleave', leave)
      leave()
    }
  }, [world, gl, active, reduce])
  const daySeconds = useRef(0)
  const nightHeader = useRef(false)
  useEffect(() => () => onNightChange(false), [onNightChange])
  const labels = useRef<ReturnType<typeof petNames> | null>(null)
  useEffect(() => {
    if (!world || !active) return
    const names = petNames(gl.domElement, world.life)
    labels.current = names
    return () => {
      names.dispose()
      labels.current = null
    }
  }, [world, gl, active])
  useFrame((_, dt) => {
    if (!world) return
    const previous = progress.current
    progress.current = reduce
      ? Number(active)
      : T.MathUtils.clamp(progress.current + Math.min(dt, 0.5) * (active ? 1 / 3 : -1 / 1.65), 0, 1)
    // Keep the twelve-minute cycle independent of animation cadence and viewport changes.
    if (!reduce && active) daySeconds.current += dt
    const phase = reduce ? 0 : (daySeconds.current * Math.PI) / 360
    const darkness = (1 - Math.cos(phase)) / 2
    const night = ease((darkness - 0.47) / 0.42)
    const dusk = Math.sin(Math.PI * darkness) ** 3 * (1 - night)
    const darkSky = night >= 0.48
    if (darkSky !== nightHeader.current) {
      nightHeader.current = darkSky
      onNightChange(darkSky)
    }
    world.shared.night.value = night
    world.shared.dusk.value = dusk
    world.shared.light.value.set(
      1 - 0.78 * night,
      1 - 0.27 * dusk - 0.67 * night,
      1 - 0.41 * dusk - 0.36 * night,
    )
    world.shared.dpr.value = gl.getPixelRatio()
    world.frame(reduce ? 0 : Math.min(dt, 0.08), progress.current, [800, 2000, 4000][quality])
    labels.current?.update()
    if (previous !== progress.current && progress.current === Number(active)) onSettled(active)
  }, -2)
  return world ? <primitive object={world.group} dispose={null} /> : null
}
