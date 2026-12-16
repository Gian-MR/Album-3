import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as T from 'three'
import { FS } from '../flowers/shader'
import { cat, butterfly, defaults, type Animals as Settings, type Coat, type Wing } from './shapes'

// Like the flower filaments, draw directly in screen space so camera zoom and
// book rotation never disturb the animal's stride or wing span.
const vertex = `
attribute float part;
attribute vec4 tint;
uniform vec2 origin,scale;
uniform float phase,angle,facing,diameter,opacity;
varying vec4 vC;
void main(){
 vec3 p=position;
 #ifdef CAT
 if(part>2.5){
   float front=mod(part-3.,2.);
   float gait=phase+front*2.48+step(4.5,part)*3.14159;
   float foot=1.-smoothstep(.08,.82,p.y);
   float lift=max(0.,sin(gait));
   p.x+=foot*(-.32*cos(gait))+(front-.5)*.23*lift*sin(foot*3.14);
   p.y+=foot*lift*.19;
 } else if(part>=0.) {
   p.y+=.029*cos(2.*phase);
   if(part==2.) p.x+=.15*sin(.48*phase+p.y)*smoothstep(.85,1.92,p.y);
   if(part==1.) p.y+=.024*sin(phase+.35);
 }
 p.x*=facing;
 #else
 float flap=.58+.72*sin(phase)+.1*sin(2.*phase);
 p.z+=abs(p.x)*sin(flap);
 p.x*=cos(flap);
 p.xy=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*p.xy;
 #endif
 gl_Position=vec4(origin+p.xy*scale,
 #ifdef CAT
 .975
 #else
 .996
 #endif
 -p.z*.001,1.);
 gl_PointSize=diameter;
 vC=vec4(tint.rgb,tint.a*opacity);
}`
function geometry(data: Float32Array) {
  const geo = new T.BufferGeometry(),
    buf = new T.InterleavedBuffer(data, 8)
  geo.setAttribute('position', new T.InterleavedBufferAttribute(buf, 3, 0))
  geo.setAttribute('part', new T.InterleavedBufferAttribute(buf, 1, 3))
  geo.setAttribute('tint', new T.InterleavedBufferAttribute(buf, 4, 4))
  return geo
}
type Model = { coat: Coat } | { wing: Wing }
function Creature({
  model,
  slot,
  count,
  still,
}: {
  model: Model
  slot: number
  count: number
  still: boolean
}) {
  const feline = 'coat' in model
  const data = useMemo(() => ('coat' in model ? cat(model.coat) : butterfly(model.wing)), [model])
  const [dots, lines] = useMemo(() => [geometry(data.dots), geometry(data.lines)], [data])
  const clock = useRef(0)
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
      },
      vertexShader: vertex,
      fragmentShader: FS,
      transparent: true,
      toneMapped: false,
    }),
    [feline],
  )
  useFrame(({ size, gl }, delta) => {
    const { width: w, height: h } = size
    const u = params.uniforms
    const small = w < 660
    const dt = still ? 0 : Math.min(delta, 0.055)
    let x: number, y: number, s: number
    if (feline) {
      s = Math.min(48, Math.max(24, w * 0.038), h * 0.066)
      // Start in sight. Change coats and direction only when beyond the viewport.
      const range = w + 4 * s
      clock.current += (dt * s * 1.42) / range
      const progress = clock.current + 0.22,
        lap = Math.floor(progress)
      group.current.visible = lap % count === slot
      if (!group.current.visible) return
      const right = lap % 2 === 0
      x = (right ? progress % 1 : 1 - (progress % 1)) * range - 2 * s
      y = h - (small && h > w * 1.55 ? 98 : 8)
      u.facing.value = right ? 1 : -1
      u.phase.value = ((clock.current * range) / s) * 4.95
    } else {
      clock.current += dt
      const time = clock.current
      // Space the three flights along one circuit, with independent banking.
      const b = time * 0.86 + slot * 2.65
      const a = time * 0.235 + (slot * Math.PI * 2) / 3 + 0.63 + 0.13 * Math.sin(b)
      const side = Math.tanh(2.8 * Math.sin(a))
      x = w * (0.5 + 0.443 * side) + Math.sin(b) * w * 0.021
      y = h * (0.5 - 0.386 * Math.cos(a)) + Math.sin(1.7 * b) * h * 0.029
      const vx = w * 1.24 * Math.cos(a) * (1 - side * side)
      const vy = h * 0.386 * Math.sin(a)
      u.angle.value = Math.atan2(-vx, -vy) + 0.42 * Math.sin(b * 1.7)
      u.phase.value = time * (15 + slot * 2.8) + slot * 2 + 0.24 * Math.sin(3 * b)
      s = Math.min(32, Math.max(15, w * 0.025), h * 0.05) * (1 + 0.16 * Math.cos(b))
    }
    u.scale.value.set((2 * s) / w, (2 * s) / h)
    u.origin.value.set((2 * x) / w - 1, 1 - (2 * y) / h)
    u.diameter.value = gl.getPixelRatio() * Math.max(1.05, s * (feline ? 0.033 : 0.047))
    u.opacity.value = still ? 1 : T.MathUtils.smoothstep(clock.current, 0, feline ? 0.024 : 0.9)
  })
  return (
    <group ref={group}>
      <points geometry={dots} frustumCulled={false} raycast={() => {}} renderOrder={6}>
        <shaderMaterial args={[params]} />
      </points>
      <lineSegments geometry={lines} frustumCulled={false} raycast={() => {}} renderOrder={7}>
        <shaderMaterial args={[params]} depthWrite={false} />
      </lineSegments>
    </group>
  )
}
export function Animals({ settings = defaults, still }: { settings?: Settings; still: boolean }) {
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
  return models.map((props) => (
    <Creature
      key={'coat' in props.model ? props.model.coat : props.model.wing}
      {...props}
      still={still}
    />
  ))
}
