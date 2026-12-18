import { useAlbumFrame } from '../scene/albumFrame'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as T from 'three'
import type { Flower } from '../album/model'
import { VS, FS } from './shader'

import { loadFlower, type Buffers } from './load'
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
type Layer = Pick<Props, 'flower' | 'open'> & {
  id: number
  data: Buffers
  entering: boolean
  leaving: boolean
}
type SprayProps = Layer & Pick<Props, 'side' | 'reduce'> & { onExit: () => void }
const blendSeconds = 1.5

export function Flowers({ flower, open, side, reduce }: Props) {
  const [layers, setLayers] = useState<Layer[]>([])
  const sequence = useRef(0)
  useEffect(() => {
    let alive = true
    const id = ++sequence.current
    // Keep the current spray intact until the worker has built its replacement.
    async function change() {
      const data = flower.species === 'none' ? null : await loadFlower(flower.species)
      if (!alive) return
      setLayers((previous) => {
        const layers = reduce ? [] : previous.map((layer) => ({ ...layer, leaving: true }))
        if (data) layers.push({ id, flower, open, data, entering: layers.length > 0, leaving: false })
        return layers
      })
    }
    change()
    return () => {
      alive = false
    }
  }, [flower, open, reduce])
  return layers.map((layer) => (
    <Spray
      key={layer.id}
      {...layer}
      side={side}
      reduce={reduce}
      onExit={() => setLayers((all) => all.filter((item) => item.id !== layer.id))}
    />
  ))
}
function Spray({ data, flower, side, reduce, open, entering, leaving, onExit }: SprayProps) {
  const elapsed = useRef(0)
  const exit = useRef(0)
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
  useAlbumFrame(({ size, pointer, gl }, dt) => {
    // Limit frame jumps when a new page uploads textures or the tab resumes.
    const delta = Math.min(dt, 0.1)
    if (!leaving) elapsed.current += delta
    else if (exit.current < blendSeconds) {
      exit.current += delta
      if (exit.current >= blendSeconds) onExit()
    }
    const t = elapsed.current + exit.current,
      still = reduce || flower.motion === 'still'
    const ratio = size.width / size.height
    const portrait = ratio < 1
    const scale = (portrait ? 0.207 * ratio : side === 1 ? 0.193 : 0.224) * (open ? 0.81 : 1)
    const arrive = reduce || !entering ? 1 : T.MathUtils.smoothstep(elapsed.current, 0, blendSeconds)
    const depart = T.MathUtils.smoothstep(exit.current, 0, blendSeconds)
    // Start partway through the staggered bloom so both sets of petals overlap.
    const bloom = entering ? 0.52 + 0.48 * arrive : Math.min(1, elapsed.current / 1.65)
    const b = still ? 1 : bloom * (1 - 0.42 * depart)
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
      u.uAlpha.value = [1, 0.64, 0.88, 0.115][i] * fade * arrive * (1 - depart)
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
