import { useAlbumFrame } from '../scene/albumFrame'
import { useEffect, useMemo, type RefObject } from 'react'
import { useLoader, useThree } from '@react-three/fiber'
import * as T from 'three'
import clothUrl from '../assets/morning.webp'
import { HEIGHT, WIDTH } from './common'

// Use a low-frequency sample of the lit folds for relief. The high frequency weave
// stays in the albedo. The surface is static, with just a small camera parallax.
const vertexShader = `
uniform sampler2D cloth;
uniform vec2 crop;
uniform vec2 drift;
varying vec2 vTex;
varying vec3 vWorld;
void main(){
 vTex=(uv-.5)*crop+.5;
 float luma=dot(textureLod(cloth,vTex,3.).rgb,vec3(.28,.58,.14));
 vec4 world=modelMatrix*vec4(position,1.);
 world.z+=(luma-.72)*.72;
 world.xy+=drift*(1.+(luma-.72)*1.8);
 vWorld=world.xyz;
 gl_Position=projectionMatrix*viewMatrix*world;
}`
const fragmentShader = `
uniform sampler2D cloth;
uniform vec2 halfBook;
uniform vec2 center;
uniform vec3 angles;
uniform float lift;
uniform float strength;
varying vec2 vTex;
varying vec3 vWorld;
float footprint(vec2 point,float radius){
 vec2 d=abs(point)-halfBook+vec2(radius);
 return length(max(d,vec2(0.)))+min(max(d.x,d.y),0.)-radius;
}
void main(){
 vec3 cotton=texture2D(cloth,vTex).rgb;
 float c=cos(angles.z),s=sin(angles.z);
 mat2 turn=mat2(c,-s,s,c);
 vec2 offset=vWorld.xy-center;
 vec2 local=turn*offset;
 float gap=clamp(lift-vWorld.z-.08+.52*(sin(angles.x)*local.y-sin(angles.y)*local.x),.48,1.55);
 // The wider shadow falls away from the window. A tighter one adds occlusion
 // just below the page block and softens as that side of the book lifts.
 vec2 sunOffset=turn*vec2(.16,-.27)*gap;
 float occlusion=1.-smoothstep(-.24*gap,.32*gap,footprint(local-sunOffset*.33,.06));
 float penumbra=1.-smoothstep(-.25*gap,.47*gap,footprint(local-sunOffset,.13));
 float shade=strength*(occlusion*.32+penumbra*.30)/(1.+.49*gap);
 gl_FragColor=vec4(cotton*(1.-shade*vec3(.90,1.02,1.08)),1.);
}`
type Props = {
  book: RefObject<T.Group>
  spread: RefObject<number>
  lift: RefObject<number>
  reduce: boolean
}
export function Bedding({ book, spread, lift, reduce }: Props) {
  const aspect = useThree((state) => state.size.width / state.size.height)
  const texture = useLoader(T.TextureLoader, clothUrl)
  const material = useMemo(
    () =>
      new T.ShaderMaterial({
        vertexShader,
        fragmentShader,
        depthWrite: false,
        toneMapped: false,
        uniforms: {
          cloth: { value: texture },
          crop: { value: new T.Vector2() },
          drift: { value: new T.Vector2() },
          halfBook: { value: new T.Vector2() },
          center: { value: new T.Vector2() },
          angles: { value: new T.Vector3() },
          strength: { value: 0 },
          lift: { value: 0 },
        },
      }),
    [texture],
  )
  useEffect(() => () => material.dispose(), [material])
  useAlbumFrame(({ size, pointer }, dt) => {
    const u = material.uniforms,
      b = book.current,
      s = b.scale.x
    const aspect = size.width / size.height
    const ratio = aspect / (texture.image.width / texture.image.height)
    u.crop.value.set(Math.min(1, ratio), Math.min(1, 1 / ratio))
    u.halfBook.value.set(
      (WIDTH + 0.1) * s * (1 + spread.current) * 0.509 * Math.cos(b.rotation.y),
      (HEIGHT + 0.07) * s * 0.51 * Math.cos(b.rotation.x),
    )
    u.angles.value.set(b.rotation.x, b.rotation.y, b.rotation.z)
    u.lift.value = lift.current
    u.center.value.set(b.position.x + 0.028, b.position.y - 0.063).multiplyScalar(1.063)
    u.strength.value = b.visible ? 1 : 0
    if (!reduce) {
      const drift = u.drift.value
      drift.x = T.MathUtils.damp(drift.x, -pointer.x * 0.029, 5, dt)
      drift.y = T.MathUtils.damp(drift.y, -pointer.y * 0.029, 5, dt)
    }
  })
  return (
    <mesh
      position-z={-0.92}
      scale={[7.47 * aspect, 7.47, 1]}
      renderOrder={-12}
      material={material}
      raycast={() => {}}
    >
      <planeGeometry args={[1, 1, 140, 96]} />
    </mesh>
  )
}
