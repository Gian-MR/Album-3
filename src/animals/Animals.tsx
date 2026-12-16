import { useAlbumFrame } from '../scene/albumFrame'
import { type RefObject, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useThree } from '@react-three/fiber'
import * as T from 'three'
import { advanceWalk, newWalk } from './chase'
import { FS } from '../flowers/shader'
import { cat, butterfly, defaults, type Animals as Settings, type Coat, type Wing } from './shapes'

// Like the flower filaments, draw directly in screen space so camera zoom and
// book rotation never disturb the animal's stride or wing span.
export const vertex = `
attribute float part;
#ifdef GARDEN
varying vec2 tex;
#else
attribute vec4 tint;
#endif
uniform vec2 origin,scale;
uniform float phase,angle,facing,diameter,opacity,jump,crouch,focus;
varying vec4 vC;
#ifdef GARDEN
uniform float restPose, wag, roll;
#endif
void main(){
 vec3 p=position;
 #ifdef CAT
 if(part>2.5){
   float front=mod(part-3.,2.);
   float gait=phase+front*2.48+step(4.5,part)*3.14159;
   float foot=1.-smoothstep(.08,.82,p.y);
   float lift=max(0.,sin(gait));
   float reach=jump*jump;
   #ifdef GARDEN
   reach=0.;
   #endif
   p.x+=(foot*(-.34*cos(gait))+(front-.5)*.23*lift*sin(foot*3.14))*(1.-reach);
   p.y+=foot*lift*.26*(1.-reach);
   // Rotate each front leg about its shoulder, with one paw leading.
   vec2 shoulder=vec2(.48,.69);
   float swing=reach*front*(part>5.?1.96:1.58);
   p.xy=shoulder+mat2(cos(swing),sin(swing),-sin(swing),cos(swing))*(p.xy-shoulder);
   p.x-=jump*(1.-front)*foot*.42;
   p.y+=jump*(1.-front)*foot*.23;
 } else if(part>=0.) {
   p.y+=.029*cos(2.*phase);
   if(part==2.) {
     float tip=smoothstep(.88,1.94,p.y);
     p.x+=.26*sin(.46*phase+p.y)*tip;
     p.y+=.075*cos(.46*phase+p.y)*tip;
   }
   if(part==1.) {
     p.y+=.036*sin(phase+.35)+focus*.09;
     float look=focus*.24;
     vec2 neck=vec2(.61,1.21);
     p.xy=neck+mat2(cos(look),sin(look),-sin(look),cos(look))*(p.xy-neck);
     // Staggered ear flicks, hinged just above the brow.
     float ear=step(.69,p.x);
     float flick=pow(max(0.,cos(.28*phase+ear*.48)),24.);
     p.x+=(ear*2.-1.)*flick*.115*smoothstep(1.50,1.84,p.y);
   }
 }
 if(part>=0.){
   p.y*=1.-.21*crouch;
   float pitch=jump*.51;
   p.y-=.8;
   p.xy=mat2(cos(pitch),sin(pitch),-sin(pitch),cos(pitch))*p.xy;
   p.y+=.8+jump*1.3;
 }
 #ifdef GARDEN
 if(part>=0.){
   if(part==2.) p.y+=wag*max(0.,-p.x-.7);
   if(part>2.5) {
     p.x+=restPose*(mod(part-3.,2.)-.45)*.72*max(0.,1.-p.y);
     p.y*=1.-.64*restPose;
   } else {
     p.y-=restPose*(part==1.?.68:.44);
     if(part==2.) p.y-=restPose*max(0.,p.y-.55)*.83;
   }
   p.y-=.42;
   p.xy=mat2(cos(roll),sin(roll),-sin(roll),cos(roll))*p.xy;
   p.y+=.42;
 }
 #endif
 p.x*=facing;
 #else
 // The tips trail the wing roots slightly on each upstroke.
 float beat=phase-.35*abs(p.x);
 float flap=.58+.81*sin(beat)+.09*sin(2.*beat);
 p.y+=.072*cos(phase);
 p.z+=abs(p.x)*sin(flap);
 p.x*=cos(flap);
 p.xy=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*p.xy;
 #endif
 gl_Position=vec4(origin+p.xy*scale,
 #ifdef CAT
 .975
 #else
 mix(.996,.971,focus)
 #endif
 -p.z*.001,1.);
 gl_PointSize=diameter;
 #ifdef GARDEN
 tex=uv;
 #else
 vC=vec4(tint.rgb,tint.a*opacity);
 #endif
}`
export function geometry(data: Float32Array) {
  const geo = new T.BufferGeometry(),
    buf = new T.InterleavedBuffer(data, 8)
  geo.setAttribute('position', new T.InterleavedBufferAttribute(buf, 3, 0))
  geo.setAttribute('part', new T.InterleavedBufferAttribute(buf, 1, 3))
  geo.setAttribute('tint', new T.InterleavedBufferAttribute(buf, 4, 4))
  return geo
}
type Model = { coat: Coat } | { wing: Wing }
type Mouse = { x: number; y: number } | null
function Creature({
  model,
  path,
  active,
  slot,
  count,
  still,
  mouse,
}: {
  model: Model
  path: RefObject<ReturnType<typeof advanceWalk>>
  active: boolean
  slot: number
  count: number
  still: boolean
  mouse: RefObject<Mouse>
}) {
  const feline = 'coat' in model
  const data = useMemo(() => ('coat' in model ? cat(model.coat) : butterfly(model.wing)), [model])
  const [dots, lines] = useMemo(() => [geometry(data.dots), geometry(data.lines)], [data])
  const clock = useRef(0)
  const reaction = useRef(new T.Vector2())
  const departure = useRef({ amount: 0, side: 0 })
  const group = useRef<T.Group>(null!)
  const params = useMemo(
    () => ({
      defines: feline ? { CAT: 1 } : {},
      uniforms: {
        origin: { value: new T.Vector2() },
        scale: { value: new T.Vector2() },
        phase: { value: 0 },
        facing: { value: 1 },
        angle: { value: 0 },
        diameter: { value: 1 },
        opacity: { value: 1 },
        jump: { value: 0 },
        crouch: { value: 0 },
        focus: { value: 0 },
      },
      vertexShader: vertex,
      fragmentShader: FS,
      // Screen-space animals sit above the entire 3D scene.
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    }),
    [feline],
  )
  useAlbumFrame(({ size, gl }, delta) => {
    const { width: w, height: h } = size
    const u = params.uniforms
    const exit = departure.current
    const walk = path.current
    const dt = still ? 0 : Math.min(delta, 0.1)
    const cursor = active && !still ? mouse.current : null
    let x: number, y: number, s: number
    clock.current += dt
    if (feline) {
      group.current.visible = walk.visible && walk.lap % count === slot
      if (!group.current.visible) return
      x = walk.x
      y = walk.ground
      s = walk.scale
      u.facing.value = walk.facing
      u.phase.value = walk.phase
      u.jump.value = walk.jump
      u.crouch.value = walk.crouch
      const attention = cursor
        ? 1 - T.MathUtils.smoothstep(Math.hypot(cursor.x - x, cursor.y - (y - s)), s, 3.5 * s)
        : 0
      reaction.current.x = T.MathUtils.damp(reaction.current.x, attention, 9, dt)
      u.focus.value = Math.max(walk.focus, reaction.current.x)
      u.crouch.value = Math.max(walk.crouch, reaction.current.x * 0.6 * (1 - walk.jump))
    } else {
      const time = clock.current
      // Space the three flights along one circuit, with independent banking.
      const b = time * 0.86 + slot * 2.65
      const a = time * 0.235 + (slot * Math.PI * 2) / 3 + 0.63 + 0.13 * Math.sin(b)
      const side = Math.tanh(2.8 * Math.sin(a))
      x = w * (0.5 + 0.443 * side) + Math.sin(b) * w * 0.021
      y = h * (0.5 - 0.386 * Math.cos(a)) + Math.sin(1.7 * b) * h * 0.029
      const entrance = still ? 1 : T.MathUtils.smoothstep(time, slot * 0.19, 1.5 + slot * 0.19)
      x = T.MathUtils.lerp(slot === 0 ? w + 48 : -48, x, entrance)
      y -= (1 - entrance) * h * 0.16
      const vx = w * 1.24 * Math.cos(a) * (1 - side * side)
      const vy = h * 0.386 * Math.sin(a)
      u.angle.value = Math.atan2(-vx, -vy) + 0.42 * Math.sin(b * 1.7)
      // One visitor per crossing dips into paw range, then lifts away.
      const lure = (walk.lap + 1) % count === slot ? walk.lure : 0
      u.focus.value = lure
      const ahead = 2.52 - 0.94 * walk.focus + walk.dodge * 1.45
      const altitude = 2.15 + 0.14 * Math.sin(6 * walk.time) + 0.64 * walk.focus + 1.68 * walk.dodge
      x = T.MathUtils.lerp(x, walk.x + walk.facing * walk.scale * ahead, lure)
      y = T.MathUtils.lerp(y, walk.ground - walk.scale * altitude, lure)
      const turn = -walk.facing * (1.26 - 0.87 * walk.dodge) - u.angle.value
      u.angle.value += Math.atan2(Math.sin(turn), Math.cos(turn)) * lure
      // Bank toward the nearer edge. Keep the wingbeat running through
      // the arc, and reverse the blend if the viewer toggles back on.
      if (!active && exit.amount === 0) {
        exit.side = x < w / 2 ? -1 : 1
      }
      exit.amount = T.MathUtils.clamp(exit.amount + (active ? -dt : dt) / (1.35 + slot * 0.22), 0, 1)
      const flight = T.MathUtils.smoothstep(exit.amount, 0, 1)
      x = T.MathUtils.lerp(x, exit.side < 0 ? -85 : w + 85, flight)
      y -= Math.sin(flight * 2.1) * Math.min(210, h * 0.24)
      const bank = -exit.side * 1.18 - u.angle.value
      u.angle.value += Math.atan2(Math.sin(bank), Math.cos(bank)) * flight
      u.phase.value =
        time * (13 + slot * 2.2) + slot * 2 + 0.24 * Math.sin(3 * b) + lure * walk.dodge * 2.3
      s = Math.min(32, Math.max(15, w * 0.025), h * 0.05) * (1 + 0.16 * Math.cos(b))
      const dx = cursor ? x - cursor.x : 0
      const dy = cursor ? y - cursor.y : 0
      const distance = Math.hypot(dx, dy)
      const radius = Math.max(70, 3.6 * s)
      const retreat = cursor ? 0.78 * (1 - T.MathUtils.smoothstep(distance, 0, radius)) : 0
      const direction = distance > 0.01 ? Math.atan2(dy, dx) : slot * 2.4 - Math.PI / 2
      reaction.current.x = T.MathUtils.damp(
        reaction.current.x,
        radius * retreat * Math.cos(direction),
        7,
        dt,
      )
      reaction.current.y = T.MathUtils.damp(
        reaction.current.y,
        radius * retreat * Math.sin(direction),
        7,
        dt,
      )
      x += reaction.current.x
      y += reaction.current.y
    }
    u.scale.value.set((2 * s) / w, (2 * s) / h)
    u.origin.value.set((2 * x) / w - 1, 1 - (2 * y) / h)
    u.diameter.value = gl.getPixelRatio() * Math.max(1.05, s * (feline ? 0.033 : 0.047))
    u.opacity.value = still ? 1 : T.MathUtils.smoothstep(clock.current, 0, feline ? 0.28 : 0.9)
  })
  return (
    <group ref={group}>
      <points geometry={dots} frustumCulled={false} raycast={() => {}} renderOrder={6}>
        <shaderMaterial args={[params]} />
      </points>
      <lineSegments geometry={lines} frustumCulled={false} raycast={() => {}} renderOrder={7}>
        <shaderMaterial args={[params]} />
      </lineSegments>
    </group>
  )
}
export function Animals({
  active,
  settings = defaults,
  still,
}: {
  active: boolean
  settings?: Settings
  still: boolean
}) {
  const [present, setPresent] = useState(active)
  const canvas = useThree((state) => state.gl.domElement)
  const mouse = useRef<Mouse>(null)
  useEffect(() => {
    if (!active || still) return
    const clear = () => {
      mouse.current = null
    }
    const track = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || event.buttons) return clear()
      const bounds = canvas.getBoundingClientRect()
      mouse.current = { x: event.clientX - bounds.left, y: event.clientY - bounds.top }
    }
    canvas.addEventListener('pointermove', track, { passive: true })
    canvas.addEventListener('pointerleave', clear)
    canvas.addEventListener('pointerdown', clear)
    window.addEventListener('blur', clear)
    return () => {
      canvas.removeEventListener('pointermove', track)
      canvas.removeEventListener('pointerleave', clear)
      canvas.removeEventListener('pointerdown', clear)
      window.removeEventListener('blur', clear)
      clear()
    }
  }, [active, still, canvas])
  const elapsed = useRef(0)
  const walk = useRef(newWalk())
  const path = useRef(advanceWalk(newWalk(), 1, 1, 0, false, true, false))
  useAlbumFrame(({ size }, dt) => {
    if (!present) return
    path.current = advanceWalk(
      walk.current,
      size.width,
      size.height,
      Math.min(dt, 0.1),
      active,
      still,
      settings.cat !== 'none' && settings.butterfly !== 'none',
    )
  }, -1)
  useLayoutEffect(() => {
    if (!present) walk.current = newWalk()
    elapsed.current = 0
    if (active || still) setPresent(active)
  }, [active, still])
  // Use the scene clock, so a paused album also pauses the exit.
  useAlbumFrame((_, dt) => {
    if (active || !present || still) return
    elapsed.current += Math.min(dt, 0.1)
    if (elapsed.current >= (settings.cat === 'none' ? 1.85 : 5.5)) setPresent(false)
  })

  const models = useMemo(() => {
    const cats: Coat[] =
      settings.cat === 'none'
        ? []
        : settings.cat === 'cycle' && !still
          ? ['black', 'orange', 'white']
          : [settings.cat === 'cycle' ? 'black' : settings.cat]
    const bugs: Wing[] =
      settings.butterfly === 'none'
        ? []
        : settings.butterfly === 'mixed'
          ? ['monarch', 'blue', 'lilac']
          : [settings.butterfly]
    return [
      ...cats.map((coat, slot) => ({ model: { coat }, slot, count: cats.length })),
      ...bugs.map((wing, slot) => ({ model: { wing }, slot, count: bugs.length })),
    ]
  }, [settings, still])
  if (!present) return null
  return models.map((props) => (
    <Creature
      key={'coat' in props.model ? props.model.coat : props.model.wing}
      {...props}
      path={path}
      active={active}
      still={still}
      mouse={mouse}
    />
  ))
}
