import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import * as T from 'three'
import { HEIGHT, WIDTH } from './common'

type Knot = [number, number, number]
type Band = {
  points: Knot[]
  width: number
  twist: number[]
  side: number
  type: 'band' | 'tail' | 'loop' | 'tie'
}
const segments = 52,
  across = 10
const bands: Band[] = [
  {
    type: 'band',
    side: 1,
    width: 0.31,
    twist: [0, 0.04, 0, -0.03],
    points: [
      [0, 0, 0.046],
      [0.015, 0.83, 0.057],
      [0, 2.02, 0.045],
      [0, HEIGHT / 2 + 0.03, 0.02],
      [0, HEIGHT / 2 + 0.065, -0.11],
      [0, HEIGHT / 2 + 0.03, -0.28],
    ],
  },
  {
    type: 'band',
    side: -1,
    width: 0.31,
    twist: [0, -0.04, 0, 0.04],
    points: [
      [0, 0, 0.043],
      [-0.015, -0.93, 0.049],
      [0, -2.1, 0.041],
      [0, -HEIGHT / 2 - 0.075, 0.024],
      [0, -HEIGHT / 2 - 0.135, -0.11],
      [0, -HEIGHT / 2 - 0.129, -0.28],
    ],
  },
  {
    type: 'tail',
    side: -1,
    width: 0.266,
    twist: [0, 0.46, -0.27, 0.11, 0.28, -0.7],
    points: [
      [0, 0, 0.146],
      [-0.31, -0.28, 0.159],
      [-0.59, -0.62, 0.092],
      [-0.62, -1.09, 0.15],
      [-0.7, -1.21, 0.071],
      [-0.82, -1.39, 0.15],
    ],
  },
  {
    type: 'tail',
    side: 1,
    width: 0.27,
    twist: [0, -0.41, 0.3, 0.56, -0.3, 0.13],
    points: [
      [0, 0, 0.125],
      [0.25, -0.2, 0.122],
      [0.44, -0.63, 0.14],
      [0.68, -0.95, 0.025],
      [0.77, -1.32, -0.1],
      [1.015, -1.64, -0.05],
    ],
  },
  {
    type: 'loop',
    side: -1,
    width: 0.303,
    twist: [-0.05, 0.2, 0.55, 1.18, 1.67, 2.17, 2.85, 3.34],
    points: [
      [0, 0, 0.18],
      [-0.31, 0.212, 0.32],
      [-0.76, 0.435, 0.375],
      [-0.868, 0.405, 0.311],
      [-0.907, 0.255, 0.19],
      [-0.72, 0.126, 0.09],
      [-0.46, 0.084, 0.109],
      [0, 0, 0.195],
    ],
  },
  {
    type: 'loop',
    side: 1,
    width: 0.309,
    twist: [0, -0.27, -0.84, -1.24, -1.75, -2.4, -2.84, -3],
    points: [
      [0, 0, 0.198],
      [0.267, 0.222, 0.312],
      [0.655, 0.456, 0.374],
      [0.903, 0.486, 0.293],
      [0.974, 0.332, 0.174],
      [0.784, 0.121, 0.11],
      [0.449, 0.074, 0.092],
      [0, 0, 0.134],
    ],
  },
  {
    type: 'tie',
    side: 0,
    width: 0.27,
    twist: [0.05, -0.1, 0.13, 0.33],
    points: [
      [0, -0.138, 0.103],
      [0.002, -0.162, 0.274],
      [-0.016, -0.071, 0.35],
      [-0.02, 0.094, 0.341],
      [0.001, 0.149, 0.239],
      [0.011, 0.121, 0.106],
    ],
  },
]
function bandGeometry(band: Band) {
  const g = new T.PlaneGeometry(1, 1, across, segments)
  const path = new T.CatmullRomCurve3(band.points.map((p) => new T.Vector3(...p)))
  const pos = g.getAttribute('position')
  const side = new T.Vector3(),
    normal = new T.Vector3(),
    offset = new T.Vector3()
  for (let i = 0; i <= segments; i++) {
    const t = i / segments,
      p = path.getPoint(t),
      d = path.getTangent(t)
    const f = t * (band.twist.length - 1),
      a = Math.floor(f)
    const twist = T.MathUtils.lerp(band.twist[a], band.twist[a + 1] ?? band.twist[a], f - a)
    // Keep the weave continuous where the wrap bends underneath the book.
    if (band.type === 'band') side.set(-band.side, 0, 0)
    else side.set(-d.y, d.x, 0).normalize()
    side.applyAxisAngle(d, twist)
    normal.crossVectors(d, side).normalize()
    let width = band.width
    if (band.type === 'loop') width *= 0.57 + 0.55 * Math.sin(t * Math.PI)
    if (band.type === 'tail') width *= 0.54 + 0.46 * Math.min(1, t * 3)
    for (let j = 0; j <= across; j++) {
      const v = (j / across) * 2 - 1
      const wave = (band.type === 'band' ? 0.003 : 0.015) * Math.cos(v * 5 + t * 3)
      offset
        .copy(p)
        .addScaledVector(side, (width * v) / 2)
        .addScaledVector(normal, (1 - v * v) * 0.018 + wave)
      if (band.type === 'tail' && i === segments) offset.addScaledVector(d, -0.063 * (1 - Math.abs(v)))
      pos.setXYZ(i * (across + 1) + j, offset.x, offset.y, offset.z)
    }
  }
  g.computeVertexNormals()
  return g
}
// The highlight follows the silk grain and rolls over the folds on both sides of the fabric.
const vert = `
varying vec2 vUV;
varying vec3 vN,vP;
void main(){
 vUV=uv;
 vN=normalize(normalMatrix*normal);
 vec4 p=modelViewMatrix*vec4(position,1.);
 vP=-p.xyz;gl_Position=projectionMatrix*p;
}`
const frag = `
varying vec2 vUV;
varying vec3 vN,vP;
uniform vec3 dye;
void main(){
 vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.);
 vec3 light=normalize(vec3(-.53,.65,.72));
 vec3 halfV=normalize(light+normalize(vP));
 float f=abs(dot(n,halfV));
 float bevel=smoothstep(.458,.477,abs(vUV.x-.5));
 float thread=.012*sin(vUV.x*233.)+.008*cos(vUV.y*1005.);
 float sheen=.23*pow(f,18.)+.32*pow(f,96.);
 float fold=sin(9.*vUV.x+1.4*sin(vUV.y*6.));
 vec3 color=dye*(.38+.67*max(dot(n,light),0.)+.12*fold+.13*bevel)
    +vec3(1.,.82,.78)*(sheen*(.84+.15*fold)+thread+.052*bevel);
 gl_FragColor=vec4(max(color,vec3(.002)),1.);
 #include <colorspace_fragment>
}`
export function Ribbon({
  color,
  release,
  pullSide,
  onHit,
}: {
  color: string
  release: RefObject<number>
  pullSide: RefObject<number>
  onHit: (id: string) => void
}) {
  const group = useRef<T.Group>(null!)
  const meshes = useMemo(
    () =>
      bands.map((band) => {
        const geo = bandGeometry(band)
        const material = new T.ShaderMaterial({
          vertexShader: vert,
          fragmentShader: frag,
          side: T.DoubleSide,
          uniforms: { dye: { value: new T.Color(color) } },
        })
        const mesh = new T.Mesh(geo, material)
        mesh.userData.side = band.side
        mesh.castShadow = true
        mesh.receiveShadow = true
        return { mesh, band, rest: geo.getAttribute('position').array.slice() }
      }),
    [color],
  )
  useEffect(
    () => () => {
      for (const { mesh } of meshes) {
        mesh.geometry.dispose()
        mesh.material.dispose()
      }
    },
    [meshes],
  )
  const previous = useRef(-1)
  useFrame(() => {
    const p = release.current
    if (p === previous.current) return
    previous.current = p
    group.current.visible = p < 0.997
    if (!group.current.visible) return
    const ease = T.MathUtils.smoothstep
    const mix = T.MathUtils.lerp
    const hand = pullSide.current
    const slip = ease(p, 0, 0.31)
    const open = ease(p, 0.26, 0.5)
    const tug = hand * 0.18 * slip * (1 - open)
    const raise = 0.17 * Math.sin(Math.PI * ease(p, 0, 0.66))
    for (const { mesh, band, rest } of meshes) {
      const pos = mesh.geometry.getAttribute('position')
      const side = band.side
      const first = side === hand
      // Each bight feeds its length into the corresponding tail. The second
      // bight slips out only once the first has passed through the knot.
      const feed = first ? slip : ease(p, 0.21, 0.49)
      const unwrap = ease(p, 0.29, 0.49)
      const loop = band.type === 'loop'
      const tie = band.type === 'tie'
      const wrap = band.type === 'band'
      mesh.visible = !((loop && feed >= 1) || (tie && unwrap >= 1))
      if (!mesh.visible) continue
      const delay = first ? 0 : 0.055
      const travel = Math.max(0, (p - 0.435 - delay) / 0.51)
      const exit = travel * travel
      const spread = ease(p, 0.37 + delay, 0.7 + delay)
      const straighten = ease(p, 0.46 + delay, 0.91 + delay)
      const sweep = Math.sin(Math.PI * straighten)
      const joinX = tug + side * (0.46 * spread + 0.52 * sweep + exit)
      const joinY = side * (0.84 * spread + 10 * exit)
      const joinZ = 0.1 + raise + 0.26 * sweep
      // Integrate a strip from the knot, preserving its width as the free
      // tip changes direction. The last few inches lag behind the pull.
      let tx = joinX,
        ty = joinY,
        tz = joinZ
      for (let i = 0; i <= segments; i++) {
        const t = i / segments
        const bend = Math.sin(Math.PI * t)
        const phase = 6 * t - 12 * p
        const freeAngle =
          mix(
            -0.62 + 0.32 * feed,
            -side * 1.34,
            ease(p, 0.41 + delay + t * 0.08, 0.85 + delay + t * 0.08),
          ) +
          0.21 * Math.sin(phase) +
          side * 0.32 * sweep * Math.cos(t * Math.PI)
        // Leave the knot tangent to the wrap, then curve toward the pull.
        const curved = ease(p, 0.32, 0.52) * (1 - ease(t, 0, 0.19))
        const angle = mix(freeAngle, (-side * Math.PI) / 2, curved)
        const dx = side * Math.cos(angle),
          dy = Math.sin(angle)
        const twist = 0.57 * Math.sin(phase + 1) * Math.sin(2.3 * t) + sweep * 0.46 * (1 - curved)
        if (i) {
          const ds = ((side > 0 ? 1.99 : 1.71) + feed * 2.08) / segments
          tx += dx * ds
          ty += dy * ds
          tz += Math.cos(phase) * ds * 0.14
        }
        const peel = 1 - ease(t, 0, 0.59)
        const straightenLip = ease(p, 0.46 + delay, 0.68 + delay)
        for (let j = 0; j <= across; j++) {
          const idx = i * (across + 1) + j
          const v = (2 * j) / across - 1
          let x = rest[idx * 3],
            y = rest[idx * 3 + 1],
            z = rest[idx * 3 + 2]
          if (loop) {
            const size = 1 - feed
            x = tug + x * size
            y = y * size - 0.15 * bend * Math.sin(Math.PI * feed)
            z = mix(z, 0.14, feed) + raise
          } else if (tie) {
            x = tug + x * (1 - unwrap) + hand * 0.09 * unwrap
            y *= 1 - unwrap
            z = mix(z, 0.11, unwrap) + raise
          } else if (wrap) {
            // Unfold the lip outside the board before drawing the two ends
            // away over opposite edges. Keep the join attached to the tail.
            const u = mix(1 - peel, t, straightenLip)
            x =
              mix(x, (-side * v * band.width) / 2, straightenLip) +
              joinX * (1 - u) +
              side * sweep * bend * 0.24
            y =
              mix(y, side * (HEIGHT / 2 + 0.42) * t, straightenLip) +
              joinY * (1 - u * (1 - straightenLip))
            z = mix(z + peel * (joinZ - 0.045), joinZ + 0.13 * bend, straightenLip)
          } else {
            const extend = feed
            const width = mix(0.086 + 0.051 * ease(t, 0, 0.18), 0.155, curved) * v
            const notch = i === segments ? 0.065 * (1 - Math.abs(v)) : 0
            x = mix(x + tug, tx - dy * width * Math.cos(twist) - dx * notch, extend)
            y = mix(y, ty + dx * width * Math.cos(twist) - dy * notch, extend)
            z = mix(z + raise, tz + width * Math.sin(twist) + 0.021 * (1 - v * v), extend)
          }
          if (Math.abs(y) < HEIGHT / 2 + 0.03 && x < 0.52) z = Math.max(z, 0.018)
          pos.setXYZ(idx, x, y, z)
        }
      }
      pos.needsUpdate = true
      mesh.geometry.computeVertexNormals()
      mesh.geometry.computeBoundingSphere()
    }
  })
  return (
    <group
      onPointerDown={(e) => {
        e.stopPropagation()
        onHit(e.object.userData.side < 0 ? 'left-tail' : 'right-tail')
      }}
      ref={group}
      position={[WIDTH * 0.887, 0, 0.018]}
    >
      {meshes.map(({ mesh }, i) => (
        <primitive key={i} object={mesh} />
      ))}
    </group>
  )
}
