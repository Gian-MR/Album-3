import { useAlbumFrame } from '../scene/albumFrame'
import { type ThreeEvent } from '@react-three/fiber'
import { useMemo, useRef, type RefObject } from 'react'
import * as T from 'three'
import { WIDTH as W, HEIGHT as H } from './common'
import { gardenInvitation } from '../album/invitation'
import { type Page, W as PX, H as PY, hitTest } from '../album/model'

type Side = { page?: Page; map?: T.Texture }
type Props = Side & { side: number; onHit: (id: string) => void; cover?: boolean }
export function Leaf({ page, map, side, onHit, cover }: Props) {
  const geometry = useMemo(() => {
    const g = new T.PlaneGeometry(W, H, 62, 1)
    const attr = g.getAttribute('position'),
      colors = []
    for (let i = 0; i < attr.count; i++) {
      const u = 0.5 + (side * attr.getX(i)) / W
      const shade = 1 - (cover ? 0.12 : 0.36) * Math.exp(-u * 23) + 0.07 * Math.sin(u * 3.7)
      colors.push(shade, shade, shade)
      attr.setZ(i, cover ? 0.004 : 0.038 * Math.sin(Math.PI * u) * Math.exp(-u * 3))
    }
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    g.computeVertexNormals()
    return g
  }, [side, cover])
  function hit(e: ThreeEvent<PointerEvent>) {
    e.stopPropagation()
    if (!page || !e.uv) return
    if (cover) {
      onHit('cover')
      return
    }
    if (page === gardenInvitation) return onHit(gardenInvitation.id)
    const item = hitTest(
      page.items.filter((i) => i.kind === 'photo' && i.asset),
      e.uv.x * PX,
      (1 - e.uv.y) * PY,
    )
    if (item) onHit(item.id)
  }
  return (
    <group position={[side * (W / 2 + 0.028), 0, 0]}>
      <mesh onPointerDown={hit} geometry={geometry} receiveShadow>
        <meshBasicMaterial
          vertexColors
          map={map || null}
          color={map ? '#ffffff' : page?.color || '#ba976e'}
        />
      </mesh>
      <mesh geometry={geometry} position-z={0.0022} receiveShadow raycast={() => {}}>
        <shadowMaterial
          transparent
          opacity={0.33}
          color="#301008"
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-1}
        />
      </mesh>
    </group>
  )
}

const divisions = 54,
  rows = 10
// Integrate the local direction along a leaf. Keeping each segment the same length
// lets the outer edge curl behind the spine without stretching the photographs.
export function TurningLeaf({
  progress,
  wrap,
  front,
  back,
  cover,
}: {
  progress: RefObject<number>
  wrap: boolean
  front: Side
  back: Side
  cover: boolean
}) {
  const geo = useMemo(() => {
    const g = new T.PlaneGeometry(W, H, divisions, rows)
    const col = new T.BufferAttribute(new Float32Array(g.getAttribute('position').count * 3), 3)
    g.setAttribute('color', col)
    return g
  }, [])
  const rev = useMemo(() => {
    const g = geo.clone(),
      uv = g.getAttribute('uv')
    for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i))
    g.setAttribute('position', geo.getAttribute('position'))
    g.setAttribute('color', geo.getAttribute('color'))
    return g
  }, [geo])
  const previous = useRef(-1)
  useAlbumFrame(() => {
    const p = progress.current
    if (p === previous.current) return
    previous.current = p
    const pos = geo.getAttribute('position'),
      color = geo.getAttribute('color')
    const phase = Math.sin(p * Math.PI)
    // In single-page mode the bound edge travels around the wire to the
    // underside of the stack. The free edge trails it through a full turn.
    const orbit = wrap ? T.MathUtils.smoothstep(p, 0.22, 0.78) * Math.PI : 0
    const angle = Math.PI * p * (wrap ? 2 : 1)
    for (let row = 0; row <= rows; row++) {
      const y = (0.5 - row / rows) * H
      let x = wrap ? 0.028 - 0.16 * Math.sin(orbit) : 0.028 * Math.cos(angle),
        z = 0.023 - 0.165 * (1 - Math.cos(orbit))
      for (let i = 0; i <= divisions; i++) {
        const u = i / divisions
        const bend = cover ? 0.075 : 1.16
        const a = wrap
          ? angle + phase * (4.2 * (0.5 - u) + 0.09 * y)
          : angle + phase * bend * (0.45 - u + 0.068 * y)
        if (i) {
          x += (Math.cos(a) * W) / divisions
          z += (Math.sin(a) * W) / divisions
        }
        const k = row * (divisions + 1) + i
        pos.setXYZ(k, x, y, z)
        const shade =
          (0.93 - 0.23 * phase + 0.12 * Math.sin(u * 5) * phase) * (1 - 0.26 * Math.exp(-u * 21))
        // The underside loses window light as it rolls behind the binding.
        const light = wrap ? shade * (1 - 0.28 * phase * Math.max(0, -Math.sin(a))) : shade
        color.setXYZ(k, light, light, light)
      }
    }
    pos.needsUpdate = true
    color.needsUpdate = true
    geo.computeVertexNormals()
    rev.setAttribute('normal', geo.getAttribute('normal'))
  })
  return (
    <group>
      <mesh geometry={geo} frustumCulled={false} castShadow>
        <meshBasicMaterial
          vertexColors
          map={front.map || null}
          color={front.map ? '#ffffff' : front.page?.color || '#cca77d'}
        />
      </mesh>
      <mesh geometry={rev} frustumCulled={false}>
        <meshBasicMaterial
          vertexColors
          side={T.BackSide}
          map={back.map || null}
          color={
            back.map
              ? '#ffffff'
              : back.page?.color || (wrap ? front.page?.color : undefined) || '#cca77d'
          }
        />
      </mesh>
    </group>
  )
}
