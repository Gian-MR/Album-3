import {useEffect,useMemo,useRef,type RefObject} from 'react'
import {useFrame} from '@react-three/fiber'
import * as T from 'three'
import {HEIGHT,WIDTH} from './common'

type Knot=[number,number,number]
type Band={points:Knot[];width:number;twist:number[];side:number;type:'band'|'tail'|'loop'|'tie'}
const segments=52,across=10
const bands:Band[]=[
 {type:'band',side:1,width:.31,twist:[0,.04,0,-.03],points:[[0,0,.046],[.015,.83,.057],[0,2.02,.045],[0,HEIGHT/2+.03,.02],[0,HEIGHT/2+.065,-.11],[0,HEIGHT/2+.03,-.28]]},
 {type:'band',side:-1,width:.31,twist:[0,-.04,0,.04],points:[[0,0,.043],[-.015,-.93,.049],[0,-2.1,.041],[0,-HEIGHT/2-.04,.011],[0,-HEIGHT/2-.075,-.11],[0,-HEIGHT/2-.03,-.28]]},
 {type:'tail',side:-1,width:.266,twist:[0,.46,-.27,.11,.28,-.7],points:[[0,0,.146],[-.31,-.28,.159],[-.59,-.62,.092],[-.62,-1.09,.15],[-.7,-1.21,.071],[-.82,-1.39,.15]]},
 {type:'tail',side:1,width:.27,twist:[0,-.41,.3,.56,-.3,.13],points:[[0,0,.125],[.25,-.2,.122],[.44,-.63,.14],[.68,-.95,.025],[.77,-1.32,-.1],[1.015,-1.64,-.05]]},
 {type:'loop',side:-1,width:.303,twist:[-.05,.2,.55,1.18,1.67,2.17,2.85,3.34],points:[[0,0,.18],[-.31,.212,.32],[-.76,.435,.375],[-.868,.405,.311],[-.907,.255,.19],[-.72,.126,.09],[-.46,.084,.109],[0,0,.195]]},
 {type:'loop',side:1,width:.309,twist:[0,-.27,-.84,-1.24,-1.75,-2.4,-2.84,-3],points:[[0,0,.198],[.267,.222,.312],[.655,.456,.374],[.903,.486,.293],[.974,.332,.174],[.784,.121,.11],[.449,.074,.092],[0,0,.134]]},
 {type:'tie',side:0,width:.27,twist:[.05,-.1,.13,.33],points:[[0,-.138,.103],[.002,-.162,.274],[-.016,-.071,.35],[-.02,.094,.341],[.001,.149,.239],[.011,.121,.106]]},
]
function bandGeometry(band:Band){
 const g=new T.PlaneGeometry(1,1,across,segments)
 const path=new T.CatmullRomCurve3(band.points.map(p=>new T.Vector3(...p)))
 const pos=g.getAttribute('position')
 const side=new T.Vector3(),normal=new T.Vector3(),offset=new T.Vector3()
 for(let i=0;i<=segments;i++){
   const t=i/segments,p=path.getPoint(t),d=path.getTangent(t)
   const f=t*(band.twist.length-1),a=Math.floor(f)
   const twist=T.MathUtils.lerp(band.twist[a],band.twist[a+1]??band.twist[a],f-a)
   side.set(-d.y,d.x,0).normalize().applyAxisAngle(d,twist)
   normal.crossVectors(d,side).normalize()
   let width=band.width
   if(band.type==='loop')width*=.57+.55*Math.sin(t*Math.PI)
   if(band.type==='tail')width*=.54+.46*Math.min(1,t*3)
   for(let j=0;j<=across;j++){
    const v=j/across*2-1
    const wave=(band.type==='band'?.003:.015)*Math.cos(v*5+t*3)
    offset.copy(p).addScaledVector(side,width*v/2).addScaledVector(normal,(1-v*v)*.018+wave)
    if(band.type==='tail'&&i===segments)offset.addScaledVector(d,-.063*(1-Math.abs(v)))
    pos.setXYZ(i*(across+1)+j,offset.x,offset.y,offset.z)
   }
 }
 g.computeVertexNormals()
 return g
}
// The highlight follows the silk grain and rolls over the folds on both sides of the fabric.
const vert=`
varying vec2 vUV;
varying vec3 vN,vP;
void main(){
 vUV=uv;
 vN=normalize(normalMatrix*normal);
 vec4 p=modelViewMatrix*vec4(position,1.);
 vP=-p.xyz;gl_Position=projectionMatrix*p;
}`
const frag=`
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
export function Ribbon({color,release,onHit}:{color:string;release:RefObject<number>;onHit:(id:string)=>void}){
 const group=useRef<T.Group>(null!)
 const meshes=useMemo(()=>bands.map(band=>{
    const geo=bandGeometry(band)
    const material=new T.ShaderMaterial({vertexShader:vert,fragmentShader:frag,side:T.DoubleSide,uniforms:{dye:{value:new T.Color(color)}}})
    const mesh=new T.Mesh(geo,material)
    mesh.castShadow=true;mesh.receiveShadow=true
    return {mesh,band,rest:geo.getAttribute('position').array.slice()}
 }),[color])
 useEffect(()=>()=>{for(const {mesh} of meshes){mesh.geometry.dispose();mesh.material.dispose()}},[meshes])
 const previous=useRef(-1)
 useFrame(()=>{
   const p=release.current
   if(p===previous.current)return
   previous.current=p
   group.current.visible=p<.997
   if(!group.current.visible)return
   const loosen=T.MathUtils.smoothstep(p,0,.67),drop=T.MathUtils.smoothstep(p,.4,1)
   for(const {mesh,band,rest} of meshes){
    const pos=mesh.geometry.getAttribute('position')
    const side=band.side
    for(let i=0;i<=segments;i++){
     const t=i/segments
     for(let j=0;j<=across;j++){
      const idx=i*(across+1)+j
      let x=rest[idx*3],y=rest[idx*3+1],z=rest[idx*3+2]
      if(band.type==='loop'){
       x=x*(1-loosen*.8)+side*t*.4*loosen
       y-=loosen*(Math.sin(t*Math.PI)*.6+t*.38)
       z+=.19*loosen
      }
      if(band.type==='tail'){
       x+=side*loosen*t*(side>0?1.28:.58)
       y-=loosen*t*(side>0?.39:.71)
       z+=loosen*Math.sin(Math.PI*t)*.38
      }
      if(band.type==='band'){
       x+=loosen*(1-t)*.19
       z+=loosen*.31*(1-t)+drop*Math.sin(4*t)*.3
      }else x+=loosen*.19
      // The far end trails the knot, bending as it slips clear of the cover.
      const fall=band.type==='band'?Math.pow(drop,1+t*.74):drop
      if(band.type==='band'){
       const slip=T.MathUtils.smoothstep(loosen,.35,1)
       x+=Math.sin(t*Math.PI)*slip*.32
       y-=t*slip*.38
       z+=Math.sin(t*Math.PI*2)*slip*.09
      }
      x+=fall*(3.7+.33*t)
      y-=fall*fall*(4.6+t)
      z-=drop*.27
      pos.setXYZ(idx,x,y,z)
     }
    }
    pos.needsUpdate=true
    mesh.geometry.computeVertexNormals()
    mesh.geometry.computeBoundingSphere()
   }
 })
 return <group onPointerDown={e=>{e.stopPropagation();onHit('cover')}} ref={group} position={[WIDTH*.887,0,.018]}>
  {meshes.map(({mesh},i)=><primitive key={i} object={mesh}/>)}
 </group>
}
