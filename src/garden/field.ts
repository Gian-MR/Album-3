import * as T from 'three'
import { flowerImage, texture } from './sprites'
import { FS } from '../flowers/shader'
import { landscape, random } from './landscape'
import { type Life } from './life'

const skyVertex = `
varying vec2 tex;
void main(){
 tex=uv;
 gl_Position=vec4(position.xy,0.,1.);
}`
const skyFragment = `
uniform sampler2D sky;
uniform float fade,night,dusk;
uniform vec2 screen;
uniform vec3 light;
varying vec2 tex;
void main(){
 vec3 c=texture2D(sky,tex).rgb;
 float y=1.-tex.y;
 c=c*light+vec3(.12,.035,.014)*dusk;
 c+=night*vec3(.025,.055,.15);
 if(y<.4){
   float skyMask=1.-smoothstep(.19,.39,y);
   c+=vec3(.13,.026,.064)*dusk*skyMask;
   if(night>0.){
     vec3 skyColor=mix(vec3(.022,.045,.15),vec3(.22,.27,.48),y*2.5);
     vec2 cell=tex*screen/39.;
     vec2 seed=fract(sin(vec2(dot(floor(cell),vec2(13.2,75.3)),dot(floor(cell),vec2(92.3,17.2))))*4731.);
     float star=length(fract(cell)-(.1+.8*seed))*39.;
     skyColor+=vec3(.93,.88,.72)*(1.-smoothstep(.2,1.45,star))*seed.x*(1.-smoothstep(.14,.22,y));
     float radius=min(screen.x*1.35,screen.y)*.04;
     float moon=length((tex-vec2(.68,.855))*screen)/radius;
     skyColor+=vec3(.26,.32,.46)*exp(-moon*.87);
     skyColor=mix(skyColor,vec3(.99,.96,.83),1.-smoothstep(.96,1.,moon));
     c=mix(c,skyColor,night*skyMask);
   }
 }
 gl_FragColor=vec4(c,fade);
}`
const wind = `
uniform vec2 screen,cursor;
uniform float time,dpr,progress,night;
uniform vec3 light;
varying vec4 vC;
vec4 project(vec2 xy){return vec4(xy/screen*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);}
float breeze(vec2 xy){
 float wave=sin(xy.x*.013-time*1.45+xy.y*.009);
 float gust=pow(.5+.5*cos(time*.65),6.);
 vec2 diff=xy-cursor;
 return (.028+.034*gust)*wave+.012*sin(time*2.1+xy.x*.07)+
   .29*(1.-smoothstep(0.,117.,length(diff)))*sign(diff.x);
}
`
const flowerVertex =
  wind +
  `
attribute vec4 plant;
attribute float variant;
varying vec2 tex;
void main(){
 float bloom=smoothstep(.27+plant.y/screen.y*.20,.79+plant.y/screen.y*.1,progress);
 float b=1.-pow(1.-bloom,3.);
 vec2 p=uv*vec2(3.,4.)-vec2(1.5,.1);
 p.x*=sin(plant.x*.13)>0.?1.:-1.;
 p.x*=.34+.66*b;
 float sway=plant.w+breeze(plant.xy-vec2(0.,plant.z*2.5));
 vec2 xy=vec2(p.x+p.y*sway,-p.y+p.x*sway*.56);
 gl_Position=project(plant.xy+xy*plant.z*(.52+.48*b));
 tex=vec2((uv.x+variant)/3.,uv.y);
 vC=vec4((vec3(1.04,.96,.89)+.09*cos(plant.x))*light,bloom);
}`
const flowerFragment = `
uniform sampler2D atlas;
varying vec2 tex;
varying vec4 vC;
void main(){
 vec4 c=texture2D(atlas,tex);
 gl_FragColor=vec4(c.rgb*vC.rgb,c.a)*vC.a;
}`
const bladeVertex =
  wind +
  `
attribute vec3 dye;
void main(){
 vec2 p=position.xy;
 p.x+=position.z*breeze(p)*2.3;
 gl_Position=project(p);
 vC=vec4(dye*light,.77*smoothstep(.22,.54,progress));
}`
const pollenVertex =
  wind +
  `
attribute float seed;
void main(){
 float a=time*(.36+.23*seed)+seed*51.;
 vec2 xy=fract(position.xy+vec2(time*.009+sin(a)*.036,-time*(.006+.013*seed)+cos(a)*.026));
 float glow=night*pow(.5+.5*cos(a*3.),5.)*smoothstep(.21,.5,xy.y);
 gl_Position=project(xy*screen);
 gl_PointSize=dpr*(position.z+glow*5.);
 vC=vec4(position.z>4.?vec3(1.,.7,.61):vec3(1.,.96,.66),(.46+.26*sin(a)+glow)*smoothstep(.55,1.,progress));
}`
const pollenFragment = `
varying vec4 vC;
void main(){
 vec2 q=gl_PointCoord-.5;
 float d=length(q);
 gl_FragColor=vec4(vC.rgb,vC.a*(1.-smoothstep(.09,.51,d)));
}`
export const overlay = { transparent: true, depthTest: false, depthWrite: false, toneMapped: false }
export function field(
  group: T.Group,
  w: number,
  h: number,
  life: Life,
  buffers: Float32Array[][],
  dpr: number,
) {
  const background = landscape(w, h)
  const ctx = background.getContext('2d')!
  const maps: T.Texture[] = []
  const sky = new T.CanvasTexture(background)
  sky.generateMipmaps = false
  sky.minFilter = T.LinearFilter
  const shared = {
    time: { value: 0 },
    light: { value: new T.Vector3(1, 1, 1) },
    dusk: { value: 0 },
    night: { value: 0 },
    progress: { value: 0 },
    fade: { value: 0 },
    screen: { value: new T.Vector2(w, h) },
    cursor: { value: new T.Vector2(-500, -500) },
    dpr: { value: dpr },
  }
  const backdrop = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      ...overlay,
      uniforms: { ...shared, sky: { value: sky } },
      vertexShader: skyVertex,
      fragmentShader: skyFragment,
    }),
  )
  group.add(backdrop)
  const randomValue = random(519)
  const grass: number[] = [],
    colors: number[] = []
  const moving = life.compact ? 1600 : 4000
  ctx.save()
  ctx.lineWidth = 0.75
  ctx.strokeStyle = '#778744ad'
  ctx.beginPath()
  for (let i = 0; i < (life.compact ? 4200 : 12500); i++) {
    const x = randomValue() * w,
      y = h * (0.437 + 0.61 * randomValue())
    const s = (y / h - 0.28) * life.size * (6 + randomValue() * 43)
    const tone = randomValue()
    const end = x + s * (randomValue() - 0.32)
    if (y - s > h) continue
    if (i >= moving) {
      ctx.moveTo(x, y)
      ctx.lineTo(end, y - s)
      continue
    }
    grass.push(x, y, 0, end, y - s, s)
    colors.push(0.19, 0.32, 0.14, 0.51 + 0.43 * tone, 0.62 + 0.3 * tone, 0.23 + 0.24 * tone)
  }
  ctx.stroke()
  ctx.restore()
  const meadow = new T.BufferGeometry()
  meadow.setAttribute('position', new T.Float32BufferAttribute(grass, 3))
  meadow.setAttribute('dye', new T.Float32BufferAttribute(colors, 3))
  const blades = new T.LineSegments(
    meadow,
    new T.ShaderMaterial({
      ...overlay,
      uniforms: shared,
      vertexShader: bladeVertex,
      fragmentShader: FS,
    }),
  )
  blades.renderOrder = 1
  group.add(blades)
  // Keep distant plant anchors for landings, but paint their pixels only once.
  buffers.forEach((data, species) => {
    for (const layer of [0, 1, 2]) {
      const plants = life.plants.filter(
        (p) =>
          Number(p.lily) === species &&
          (p.front ? 2 : p.s < life.size * 25 ? 0 : 1) === layer &&
          p.y - 4.5 * p.s < h,
      )
      if (!plants.length) continue
      const tiles = [-0.32, 0, 0.32].map((angle) => flowerImage(data, layer, life.compact, angle))
      const variant = (x: number) => Math.round(1 + Math.sin(x))
      if (layer === 0) {
        for (const p of plants) {
          ctx.save()
          ctx.translate(p.x, p.y)
          ctx.transform(p.s, p.lean * p.s * 0.56, -p.lean * p.s, p.s, 0, 0)
          if (Math.sin(p.x * 0.13) > 0) ctx.scale(-1, 1)
          ctx.drawImage(tiles[variant(p.x)], -1.5, -3.9, 3, 4)
          ctx.restore()
        }
        continue
      }
      const atlas = document.createElement('canvas')
      atlas.width = tiles[0].width * 3
      atlas.height = tiles[0].height
      tiles.forEach((tile, i) => atlas.getContext('2d')!.drawImage(tile, i * tile.width, 0))
      const map = texture(atlas)
      maps.push(map)
      const geo = new T.InstancedBufferGeometry()
      const quad = new T.PlaneGeometry()
      geo.setIndex(quad.index)
      geo.setAttribute('position', quad.attributes.position)
      geo.setAttribute('uv', quad.attributes.uv)
      geo.setAttribute(
        'plant',
        new T.InstancedBufferAttribute(
          new Float32Array(plants.flatMap((p) => [p.x, p.y, p.s, p.lean])),
          4,
        ),
      )
      geo.setAttribute(
        'variant',
        new T.InstancedBufferAttribute(
          Float32Array.from(plants, (p) => variant(p.x)),
          1,
        ),
      )
      geo.instanceCount = plants.length
      const obj = new T.Mesh(
        geo,
        new T.ShaderMaterial({
          ...overlay,
          premultipliedAlpha: true,
          side: T.DoubleSide,
          forceSinglePass: true,
          uniforms: { ...shared, atlas: { value: map } },
          vertexShader: flowerVertex,
          fragmentShader: flowerFragment,
        }),
      )
      obj.renderOrder = layer === 1 ? 5 : 80
      group.add(obj)
    }
  })
  const motes = new T.BufferGeometry()
  const count = life.compact ? 36 : 88
  motes.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      Array.from({ length: count }, (_, i) => [
        randomValue(),
        randomValue(),
        i % 14 ? 1.6 + 2.4 * randomValue() : 8,
      ]).flat(),
      3,
    ),
  )
  motes.setAttribute('seed', new T.Float32BufferAttribute(Array.from({ length: count }, randomValue), 1))
  const pollen = new T.Points(
    motes,
    new T.ShaderMaterial({
      ...overlay,
      uniforms: shared,
      vertexShader: pollenVertex,
      fragmentShader: pollenFragment,
    }),
  )
  pollen.renderOrder = 120
  group.add(pollen)
  const flowers = group.children.filter((o) => o.renderOrder >= 5 && o.renderOrder <= 80)
  return {
    shared,
    maps: [sky, ...maps],
    update(progress: number, limit: number) {
      backdrop.visible = progress > 0.08
      blades.visible = progress > 0.22
      meadow.setDrawRange(0, Math.min(limit * 2, grass.length / 3))
      for (const bed of flowers) bed.visible = progress > (bed.renderOrder === 80 ? 0.47 : 0.35)
      pollen.visible = progress > 0.55
    },
  }
}
