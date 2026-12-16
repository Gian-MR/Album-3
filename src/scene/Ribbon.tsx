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
      [0, -HEIGHT / 2 - 0.04, 0.011],
      [0, -HEIGHT / 2 - 0.075, -0.11],
      [0, -HEIGHT / 2 - 0.03, -0.28],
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
    side.set(-d.y, d.x, 0).normalize().applyAxisAngle(d, twist)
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
  onHit,
}: {
  color: string
  release: RefObject<number>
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
    const loosen = T.MathUtils.smoothstep(p, 0, 0.67),
      drop = T.MathUtils.smoothstep(p, 0.4, 1)
    for (const { mesh, band, rest } of meshes) {
      const pos = mesh.geometry.getAttribute('position')
      const side = band.side
      for (let i = 0; i <= segments; i++) {
        const t = i / segments
        for (let j = 0; j <= across; j++) {
          const idx = i * (across + 1) + j
          let x = rest[idx * 3],
            y = rest[idx * 3 + 1],
            z = rest[idx * 3 + 2]
          if (band.type === 'loop') {
            x = x * (1 - loosen * 0.8) + side * t * 0.4 * loosen
            y -= loosen * (Math.sin(t * Math.PI) * 0.6 + t * 0.38)
            z += 0.19 * loosen
          }
          if (band.type === 'tail') {
            x += side * loosen * t * (side > 0 ? 1.28 : 0.58)
            y -= loosen * t * (side > 0 ? 0.39 : 0.71)
            z += loosen * Math.sin(Math.PI * t) * 0.38
          }
          if (band.type === 'band') {
            x += loosen * (1 - t) * 0.19
            z += loosen * 0.31 * (1 - t) + drop * Math.sin(4 * t) * 0.3
          } else x += loosen * 0.19
          // The far end trails the knot, bending as it slips clear of the cover.
          const fall = band.type === 'band' ? Math.pow(drop, 1 + t * 0.74) : drop
          if (band.type === 'band') {
            const slip = T.MathUtils.smoothstep(loosen, 0.35, 1)
            x += Math.sin(t * Math.PI) * slip * 0.32
            y -= t * slip * 0.38
            z += Math.sin(t * Math.PI * 2) * slip * 0.09
          }
          x += fall * (3.7 + 0.33 * t)
          y -= fall * fall * (4.6 + t)
          z -= drop * 0.27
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
        onHit('cover')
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
