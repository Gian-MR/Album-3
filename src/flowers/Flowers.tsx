import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as T from 'three'
import type { Flower } from '../album/model'
import { VS, FS } from './shader'

type Buffers = Float32Array[]
const cache = new Map<string, Promise<Buffers>>()
let worker: Worker | undefined
function load(key: string) {
  if (cache.has(key)) return cache.get(key)!
  worker ??= new Worker(new URL('./worker.js', import.meta.url), { type: 'module' })
  const result = new Promise<Buffers>((resolve) => {
    function onMessage({ data }: MessageEvent<{ key: string; buffers: Buffers }>) {
      if (data.key !== key) return
      worker?.removeEventListener('message', onMessage)
      resolve(data.buffers)
    }
    worker!.addEventListener('message', onMessage)
    worker!.postMessage(key)
  })
  if (cache.size >= 3) cache.delete(cache.keys().next().value!)
  cache.set(key, result)
  return result
}
function geometry(array: Float32Array) {
  const geo = new T.BufferGeometry(),
    buf = new T.InterleavedBuffer(array, 11)
  for (const [name, offset, n] of [
    ['aPos', 0, 3],
    ['aCol', 3, 3],
    ['aVec', 6, 3],
    ['aSF', 9, 2],
  ] as const) {
    geo.setAttribute(name, new T.InterleavedBufferAttribute(buf, n, offset))
  }
  // Three uses position.count to determine the number of line or point vertices.
  geo.setAttribute('position', geo.getAttribute('aPos'))
  return geo
}
type Props = { flower: Flower; side: number; reduce: boolean; open: boolean }
export function Flowers(props: Props) {
  const species = props.flower.species
  const [data, setData] = useState<Buffers>()
  useEffect(() => {
    let alive = true
    if (species !== 'none')
      load(species).then((result) => {
        if (alive) setData(result)
      })
    return () => {
      alive = false
    }
  }, [species])
  return species !== 'none' && data ? <Spray key={species} data={data} {...props} /> : null
}
function Spray({ data, flower, side, reduce, open }: Props & { data: Buffers }) {
  const elapsed = useRef(0)
  const geometrySet = useMemo(() => data.map(geometry), [data])
  const uniforms = useMemo(
    () =>
      [1, 0.71, 0.92, 0.19].map(() => ({
        uR: { value: new T.Matrix3() },
        uT: { value: 0 },
        uF: { value: 1 },
        uAsp: { value: 1 },
        uPs: { value: 1 },
        uAlpha: { value: 0 },
        uBias: { value: 0 },
        uHair: { value: 1 },
        uCamW: { value: 7.3 },
        uCamY: { value: 0 },
        uBloom: { value: 1 },
        uDir: { value: side },
        uCenter: { value: new T.Vector2() },
        uTint: { value: new T.Color(flower.tint || '#ffffff').convertLinearToSRGB() },
        uToned: { value: flower.tint ? 1 : 0 },
      })),
    [flower.tint, side],
  )
  const materials = useMemo(
    () =>
      uniforms.map(
        (u, i) =>
          new T.ShaderMaterial({
            uniforms: u,
            vertexShader: VS,
            fragmentShader: FS,
            transparent: true,
            depthWrite: i === 0,
            toneMapped: false,
          }),
      ),
    [uniforms],
  )
  useEffect(() => () => materials.forEach((m) => m.dispose()), [materials])
  const rotation = useMemo(() => new T.Matrix4(), [])
  const angles = useMemo(() => new T.Euler(), [])
  useEffect(() => () => geometrySet.forEach((g) => g.dispose()), [geometrySet])
  useFrame(({ size, pointer, gl }, dt) => {
    elapsed.current += dt
    const t = elapsed.current,
      still = reduce || flower.motion === 'still'
    const ratio = size.width / size.height
    const portrait = ratio < 1
    const scale = (portrait ? 0.207 * ratio : side === 1 ? 0.193 : 0.224) * (open ? 0.81 : 1)
    const b = still ? 1 : Math.min(1, t / 1.65)
    const fade = flower.motion === 'fade' ? 1 - T.MathUtils.smoothstep(t, 2.2, 4) : 1
    const spin = side === 1 ? Math.PI - 0.89 : -0.54
    angles.set(
      still ? 0.18 : 0.15 + pointer.y * 0.23,
      still ? 0 : pointer.x * 0.33 + 0.12 * Math.sin(t * 0.49),
      spin,
      'ZXY',
    )
    rotation.makeRotationFromEuler(angles)
    uniforms.forEach((u, i) => {
      u.uR.value.setFromMatrix4(rotation)
      u.uT.value = still ? 1 : t
      u.uBloom.value = b
      u.uAsp.value = ratio
      u.uF.value = scale * 7.3
      u.uPs.value = gl.getPixelRatio() * Math.max(1.52, (scale * size.height) / 112)
      u.uHair.value = still ? 1 : 1 + 0.42 * Math.sin(t * 0.54)
      u.uAlpha.value = [1, 0.64, 0.88, 0.115][i] * fade
      u.uCenter.value.set(
        side * (portrait ? 0.73 : open ? 0.93 : 0.78),
        side * (portrait ? 0.664 : open ? 0.558 : 0.45),
      )
    })
  })
  return (
    <>
      {geometrySet.map((g, i) => {
        if (!data[i].length) return null
        const props = {
          material: materials[i],
          geometry: g,
          frustumCulled: false,
          renderOrder: -7 + i,
          raycast: () => {},
        }

        return i === 0 ? <points key={i} {...props} /> : <lineSegments key={i} {...props} />
      })}
    </>
  )
}
