import {useMemo} from 'react'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {WIDTH as W,HEIGHT as H} from './common'

function edgeTexture(){
 const c=document.createElement('canvas')
 c.width=256;c.height=128
 const ctx=c.getContext('2d')!
 for(let i=0;i<c.height;i++){
  ctx.fillStyle=['#b69c76','#796143','#cdb289','#e3cda4','#c3a57e','#937854','#d7bb94'][i%7]
  ctx.fillRect(0,i,c.width,1)
 }
 const map=new T.CanvasTexture(c)
 map.colorSpace=T.SRGBColorSpace
 map.anisotropy=4
 return map
}
export function Stack({side,color}:{side:number;color:string}){
 const geo=useMemo(()=>new RoundedBoxGeometry(W+.075,H+.09,.071,3,.034),[])
 const pages=useMemo(()=>new RoundedBoxGeometry(W+.018,H+.012,.172,2,.014),[])
 const map=useMemo(edgeTexture,[])
 return <group position={[side*(W/2+.028),0,0]}>
   <mesh geometry={geo} position={[side*.016,-.05,-.223]} castShadow>
     <meshStandardMaterial color={color} roughness={.9}/>
   </mesh>
   <mesh geometry={pages} position={[side*.012,-.027,-.103]} castShadow>
    <meshBasicMaterial map={map}/>
   </mesh>
 </group>
}

// Paired, bent brass wires enter small recessed sockets on both sides of the binding.
export function Binding(){
 const ring=useMemo(()=>{
   const points=[]
   for(let i=0;i<=42;i++){
    const t=i/42*Math.PI*2
    points.push(new T.Vector3(.181*Math.cos(t),.016*Math.sin(t*2),.245*Math.sin(t)-.08))
   }
   return new T.TubeGeometry(new T.CatmullRomCurve3(points,true),52,.016,9,true)
 },[])
 const wire=useMemo(()=>new T.MeshStandardMaterial({color:'#ac8562',metalness:.86,roughness:.245}),[])
 return <group>
 {Array.from({length:15},(_,i)=><group key={i} position={[0,(i-7)*.287,0]}>
    {[-1,1].map(s=><mesh key={s} geometry={ring} material={wire} castShadow position={[0,s*.024,0]}/>)}
 </group>)}
 </group>
}
export function Sockets({side}:{side:number}){
 const socket=useMemo(()=>new RoundedBoxGeometry(.092,.122,.014,3,.007),[])
 return <group>
 {Array.from({length:15},(_,i)=><mesh key={i} geometry={socket} position={[side*.172,(i-7)*.287,.014]}>
   <meshStandardMaterial color="#251814" metalness={.18} roughness={.7}/>
 </mesh>)}
 </group>
}

function shadowTexture(){
 const c=document.createElement('canvas')
 c.width=768;c.height=768
 const ctx=c.getContext('2d')!
 // Paint two penumbras into a reusable texture with transparent, feathered margins.
 ctx.fillStyle='#281208'
 ctx.shadowColor='#2c170fbd'
 ctx.shadowOffsetX=780
 for(const blur of [43,19]){
   ctx.shadowBlur=blur
   ctx.fillRect(-780+123,123,522,522)
 }
 const result=new T.CanvasTexture(c)
 result.colorSpace=T.SRGBColorSpace
 return result
}
export function Shadow(){
 const tex=useMemo(shadowTexture,[])
 return <mesh position={[.085,-.185,-.54]} raycast={()=>{}} renderOrder={-10}>
    <planeGeometry args={[W*1.51,H*1.49]}/>
    <meshBasicMaterial transparent map={tex} depthWrite={false} opacity={.61}/>
 </mesh>
}

