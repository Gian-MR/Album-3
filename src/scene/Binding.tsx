import { useMemo } from 'react'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { WIDTH as W, HEIGHT as H } from './common'

function edgeTexture() {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 128
  const ctx = c.getContext('2d')!
  for (let i = 0; i < c.height; i++) {
    ctx.fillStyle = ['#b69c76', '#796143', '#cdb289', '#e3cda4', '#c3a57e', '#937854', '#d7bb94'][i % 7]
    ctx.fillRect(0, i, c.width, 1)
  }
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}
export function Stack({ side, color }: { side: number; color: string }) {
  const geo = useMemo(() => new RoundedBoxGeometry(W + 0.075, H + 0.09, 0.071, 3, 0.034), [])
  const pages = useMemo(() => new RoundedBoxGeometry(W + 0.018, H + 0.012, 0.172, 2, 0.014), [])
  const map = useMemo(edgeTexture, [])
  return (
    <group position={[side * (W / 2 + 0.028), 0, 0]}>
      <mesh geometry={geo} position={[side * 0.016, -0.05, -0.223]} castShadow>
        <meshStandardMaterial color={color} roughness={0.9} />
      </mesh>
      <mesh geometry={pages} position={[side * 0.012, -0.027, -0.103]} castShadow>
        <meshBasicMaterial map={map} />
      </mesh>
    </group>
  )
}

// Paired, bent brass wires enter small recessed sockets on both sides of the binding.
export function Binding() {
  const ring = useMemo(() => {
    const points = []
    for (let i = 0; i <= 42; i++) {
      const t = (i / 42) * Math.PI * 2
      points.push(
        new T.Vector3(0.181 * Math.cos(t), 0.016 * Math.sin(t * 2), 0.245 * Math.sin(t) - 0.08),
      )
    }
    return new T.TubeGeometry(new T.CatmullRomCurve3(points, true), 52, 0.016, 9, true)
  }, [])
  const wire = useMemo(
    () => new T.MeshStandardMaterial({ color: '#ac8562', metalness: 0.86, roughness: 0.245 }),
    [],
  )
  return (
    <group>
      {Array.from({ length: 15 }, (_, i) => (
        <group key={i} position={[0, (i - 7) * 0.287, 0]}>
          {[-1, 1].map((s) => (
            <mesh key={s} geometry={ring} material={wire} castShadow position={[0, s * 0.024, 0]} />
          ))}
        </group>
      ))}
    </group>
  )
}
export function Sockets({ side }: { side: number }) {
  const socket = useMemo(() => new RoundedBoxGeometry(0.092, 0.122, 0.014, 3, 0.007), [])
  return (
    <group>
      {Array.from({ length: 15 }, (_, i) => (
        <mesh key={i} geometry={socket} position={[side * 0.172, (i - 7) * 0.287, 0.014]}>
          <meshStandardMaterial color="#251814" metalness={0.18} roughness={0.7} />
        </mesh>
      ))}
    </group>
  )
}
