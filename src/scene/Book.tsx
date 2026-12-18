import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as T from 'three'
import { AlbumPaused } from './albumFrame'
import { Animals } from '../animals/Animals'
import { Bedding } from './Bedding'
import { Binding, Stack, Sockets } from './Binding'
import { Leaf, TurningLeaf } from './Leaf'
import { type SceneProps, WIDTH as W, HEIGHT as H } from './common'
import { Ribbon } from './Ribbon'
import { Flowers } from '../flowers/Flowers'
import { usePapers } from './usePaper'
import { createPage } from '../album/model'

const Garden = lazy(() => import('../garden/Garden'))
const smooth = T.MathUtils.smoothstep
const blank = createPage()
const releaseSeconds = 4.1
const coverSeconds = 1.06

function WindowLight() {
  const { gl, scene } = useThree()
  useEffect(() => {
    const c = document.createElement('canvas')
    c.width = 256
    c.height = 128
    const ctx = c.getContext('2d')!
    ctx.fillStyle = '#4f3e33'
    ctx.fillRect(0, 0, 256, 128)
    ctx.fillStyle = '#f9e5ce'
    ctx.fillRect(0, 0, 256, 37)
    ctx.fillRect(0, 106, 256, 22)
    ctx.fillStyle = '#fff'
    ctx.fillRect(12, 46, 65, 53)
    ctx.fillRect(84, 46, 25, 53)
    ctx.fillRect(188, 35, 41, 57)
    const hdr = new T.CanvasTexture(c)
    hdr.mapping = T.EquirectangularReflectionMapping
    hdr.colorSpace = T.SRGBColorSpace
    const gen = new T.PMREMGenerator(gl)
    const env = gen.fromEquirectangular(hdr)
    scene.environment = env.texture
    return () => {
      scene.environment = null
      env.dispose()
      hdr.dispose()
      gen.dispose()
    }
  }, [gl, scene])
  return (
    <>
      <hemisphereLight args={['#fff1dc', '#c29976', 1.35]} />
      <directionalLight
        position={[-3, 4, 7]}
        color="#fff4e3"
        intensity={2.2}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-near={1}
        shadow-camera-far={20}
        shadow-camera-left={-5}
        shadow-camera-right={5}
        shadow-camera-top={4}
        shadow-camera-bottom={-4}
        shadow-bias={-0.00045}
        shadow-normalBias={0.01}
        shadow-radius={4}
      />
    </>
  )
}

function Scene(props: SceneProps & { onResolution: (dpr: number) => void }) {
  const { album, single, reduce, onFinish, onReady, highlight, onHit } = props
  // The DOM and the Three scene commit independently. Mount the destination
  // leaves and their pointer handlers before the viewer accepts the first tap.
  const [landed, setLanded] = useState<SceneProps['move']>(null)
  const settled = landed && landed === props.move
  const preview = props.move ? null : props.previewTurn
  const move = settled ? null : (props.move ?? preview)
  const index = settled ? landed.to : props.index
  const albumGroup = useRef<T.Group>(null!)
  const gardenProgress = useRef(0)
  const root = useRef<T.Group>(null!),
    spine = useRef<T.Group>(null!),
    left = useRef<T.Group>(null!)
  const expansion = useRef(0),
    lift = useRef(0),
    body = useRef<T.Group>(null!)
  const turn = useRef(0),
    release = useRef(0),
    finished = useRef(false)
  const early = move ? Math.min(move.from, move.to) : index,
    late = move ? Math.max(move.from, move.to) : index
  const forward = move ? move.to > move.from : true
  const closed = early === -1
  const wrap = single && !closed
  const rightPage = (i: number) =>
    i === -1 ? album.cover : (album.pages[i + (single ? 0 : 1)] ?? blank)
  const leftPage = (i: number) => (i === -1 || single ? undefined : album.pages[i])
  const front = rightPage(early),
    back = leftPage(late),
    baseLeft = leftPage(early),
    baseRight = rightPage(late)
  const pages = useMemo(
    () => [...new Set([front, back, baseLeft, baseRight].filter((p) => p != null))],
    [front, back, baseLeft, baseRight],
  )
  const maps = usePapers(album, pages, highlight)
  const ready = pages.every((p) => maps.has(p))
  const first = useRef(false)
  useEffect(() => {
    if (ready && !first.current) {
      first.current = true
      onReady()
    }
  }, [ready, onReady])
  const time = useRef(0)
  const lastMove = useRef(move)
  const prev = useRef(false)
  const rise = useRef(props.intro ? 0 : 1),
    pulled = useRef(0)
  // While the next textures load, keep the current spread under the camera.
  const turning = move && ready
  const stationary = move && !ready ? move.from : index
  // Once the cover lands, use its resting mesh while the satin winds back on.
  const [shut, setShut] = useState<SceneProps['move']>(null)
  const tying = !!move && move === shut
  const closing = closed && !forward
  const pageR = tying ? album.cover : turning ? baseRight : rightPage(stationary)
  const pageL = turning ? baseLeft : leftPage(stationary)
  const showRibbon = closed && (!closing || tying)
  const floral = props.move?.to ?? index
  const flower = floral < 0 ? album.cover.flower : (album.pages[floral]?.flower ?? album.cover.flower)
  const flowerR = single || floral < 0 ? flower : (album.pages[floral + 1]?.flower ?? flower)
  useFrame(({ size, viewport, clock, pointer }, dt) => {
    if (!props.garden && !props.gardenSettled) gardenProgress.current = 0
    const fade = smooth(gardenProgress.current, 0.04, 0.41)
    albumGroup.current.visible = gardenProgress.current < 0.5
    if (!albumGroup.current.visible && !move) return
    if (lastMove.current !== move) {
      pulled.current = release.current
      time.current = 0
      lastMove.current = move
      finished.current = false
      if (settled) onFinish()
    }
    if (turning) time.current += Math.min(closed ? 0.05 : 0.2, dt)
    if (!props.intro) rise.current = Math.min(1, rise.current + dt * 1.15)
    const reveal = 1 - Math.pow(1 - rise.current, 3)
    const seconds = reduce ? 10 : time.current
    const duration = releaseSeconds * (1 - pulled.current)
    const unwrap = closed && forward ? duration : 0
    let flip = turning
      ? smooth(seconds, unwrap, unwrap + (closed ? coverSeconds : wrap ? 1.04 : 0.81))
      : 0
    if (turning && preview) flip = preview.progress.current
    else if (turning && move.swipe && !closed) {
      // Finish the same curl from the point where the finger released it.
      const { progress, speed } = move.swipe
      // A single sheet travels twice as far around the wire as a spread.
      const fullTurn = (wrap ? 1.28 : 1.04) - Math.min(speed, 1.5) * 0.14
      const remaining = Math.max(0.45, fullTurn * Math.sqrt(1 - progress))
      const t = Math.min(1, seconds / remaining)
      flip = progress + (1 - progress) * (t + t * t * (1 - t))
    }
    turn.current = forward ? flip : 1 - flip
    const opening = closed ? (move ? turn.current : 0) : 1
    const spread = single ? 0 : opening
    const desired = closing
      ? 1 - T.MathUtils.clamp((seconds - coverSeconds) / releaseSeconds, 0, 1)
      : move && forward && closed
        ? Math.min(1, pulled.current + seconds / releaseSeconds)
        : props.pull.current
    release.current = reduce || move ? desired : T.MathUtils.damp(release.current, desired, 15, dt)
    if (!move)
      release.current =
        props.pull.current > 0.01 ? Math.max(release.current, props.pull.current) : release.current
    if (closing && flip === 1 && !tying && !reduce) setShut(move)
    if (turning && flip === 1 && (!closing || desired === 0) && !finished.current) {
      finished.current = true
      setLanded(move)
    }
    // Zoom out far enough for a spread, then bring the paper back into reading distance.
    const view = props.pinch?.current ?? props.view
    const w = size.width,
      h = size.height
    const vertical = Math.min(h * 0.82, Math.max(h * 0.57, h - (h < 515 ? 130 : w < 655 ? 183 : 197)))
    const fitted = Math.min(vertical / H, (w * (single ? 0.855 : 0.85)) / (W * (1 + spread)))
    const px = fitted * (0.89 + 0.086 * opening)
    const scale =
      ((px * viewport.height) / h) *
      view.zoom *
      (0.82 + 0.18 * reveal) *
      (single ? 0.876 + 0.124 * opening : 1)
    const t = reduce ? 0 : clock.elapsedTime
    const hover = reduce ? 0 : Math.sin(t * 1.13)
    const parallax = reduce ? 0 : Math.max(0, Math.min(1, 1.5 - view.zoom))
    const camera = root.current
    const targetX = (view.panX * viewport.width) / w - (single ? 0.057 : 0) * (1 - opening)
    const targetY =
      (-view.panY * viewport.height) / h + hover * 0.028 + 0.16 * (1 - opening) - 0.42 * (1 - reveal)
    const damp = (a: number, b: number) =>
      props.pinch || reduce || !prev.current ? b : T.MathUtils.damp(a, b, 15, dt)
    camera.scale.setScalar(damp(camera.scale.x, scale))
    camera.position.set(damp(camera.position.x, targetX), damp(camera.position.y, targetY), 0)
    camera.rotation.set(
      damp(camera.rotation.x, -0.2 + 0.077 * opening + view.tiltX + pointer.y * parallax * 0.04),
      damp(camera.rotation.y, -0.085 * (1 - opening) + view.tiltY + pointer.x * parallax * 0.05),
      damp(camera.rotation.z, 0.095 - 0.085 * opening + 0.006 * hover),
    )
    spine.current.position.x = (-W / 2) * (1 - spread)
    left.current.visible = spread > 0.001
    left.current.scale.x = Math.max(0.001, smooth(spread, 0.45, 0.96))
    expansion.current = spread
    lift.current = hover * 0.055
    body.current.position.z = hover * 0.038
    body.current.scale.setScalar(1 - 0.18 * fade)
    body.current.position.y = -0.64 * fade
    camera.visible = !props.intro && (first.current || ready)
    prev.current = true
  }, -1)
  return (
    <>
      {(props.garden || props.gardenSettled) && (
        <Suspense fallback={null}>
          <Garden
            onResolution={props.onResolution}
            active={props.garden}
            reduce={reduce}
            progress={gardenProgress}
            onNightChange={props.onNightChange}
            onSettled={props.onGardenSettled}
          />
        </Suspense>
      )}
      <AlbumPaused.Provider value={props.garden && props.gardenSettled}>
        <group ref={albumGroup}>
          <WindowLight />
          {!props.intro && <Animals active={props.animalMode} settings={album.animals} still={reduce} />}
          <Bedding book={root} spread={expansion} lift={lift} reduce={reduce} />
          <Flowers reduce={reduce} open={floral >= 0} flower={flower} side={-1} />
          <Flowers reduce={reduce} open={floral >= 0} flower={flowerR} side={1} />
          <group ref={root}>
            <group ref={body}>
              <group ref={spine}>
                <Stack side={1} color={album.cover.color} />
                <group ref={left}>
                  <Sockets side={-1} />
                  <Stack side={-1} color={album.cover.color} />
                  {pageL && <Leaf side={-1} page={pageL} map={maps.get(pageL)} onHit={onHit} />}
                </group>
                <Leaf
                  side={1}
                  page={pageR}
                  map={maps.get(pageR)}
                  cover={pageR === album.cover}
                  onHit={onHit}
                />
                {turning && !tying && (
                  <TurningLeaf
                    progress={turn}
                    wrap={wrap}
                    cover={closed}
                    front={{ page: front, map: maps.get(front) }}
                    back={{ page: back, map: back ? maps.get(back) : undefined }}
                  />
                )}
                <Binding />
                <Sockets side={1} />
                {showRibbon && (
                  <Ribbon
                    pullSide={props.pullSide}
                    onHit={onHit}
                    release={release}
                    color={album.ribbon}
                  />
                )}
              </group>
            </group>
          </group>
        </group>
      </AlbumPaused.Provider>
    </>
  )
}

export default function Book(props: SceneProps) {
  const [resolution, setResolution] = useState(1.25)
  const [hidden, setHidden] = useState(document.hidden)
  useEffect(() => {
    const sync = () => setHidden(document.hidden)
    document.addEventListener('visibilitychange', sync)
    return () => document.removeEventListener('visibilitychange', sync)
  }, [])
  return (
    <Canvas
      camera={{ position: [0, 0, 14], fov: 27, near: 0.1, far: 80 }}
      dpr={[1, props.garden && props.gardenSettled ? resolution : 2]}
      shadows="percentage"
      gl={{ alpha: true, antialias: true, toneMapping: T.NoToneMapping }}
      frameloop={
        hidden ||
        props.paused ||
        (props.garden && props.gardenSettled) ||
        (props.reduce && !props.move && !props.pinch)
          ? 'demand'
          : 'always'
      }
    >
      <Scene {...props} onResolution={setResolution} />
    </Canvas>
  )
}
