import {useFrame,type ThreeEvent} from '@react-three/fiber'
import {useMemo,useRef,type RefObject} from 'react'
import * as T from 'three'
import {WIDTH as W,HEIGHT as H} from './common'
import {type Page,W as PX,H as PY,hitTest} from '../album/model'

type Side={page?:Page;map?:T.Texture}
type Props=Side & {side:number;onHit:(id:string)=>void;cover?:boolean}
export function Leaf({page,map,side,onHit,cover}:Props){
 const geometry=useMemo(()=>{
   const g=new T.PlaneGeometry(W,H,62,1)
   const attr=g.getAttribute('position'),colors=[]
   for(let i=0;i<attr.count;i++){
     const u=.5+side*attr.getX(i)/W
     const shade=1-(cover?.12:.36)*Math.exp(-u*23)+.07*Math.sin(u*3.7)
     colors.push(shade,shade,shade)
     attr.setZ(i,cover?.004:.038*Math.sin(Math.PI*u)*Math.exp(-u*3))
   }
   g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
   g.computeVertexNormals()
   return g
 },[side,cover])
 function hit(e:ThreeEvent<PointerEvent>){
   e.stopPropagation()
   if(!page || !e.uv)return
   if(cover){onHit('cover');return}
   const item=hitTest(page.items.filter(i=>i.kind==='photo'&&i.asset),e.uv.x*PX,(1-e.uv.y)*PY)
   if(item)onHit(item.id)
 }
 return <group position={[side*(W/2+.028),0,0]}>
   <mesh onPointerDown={hit} geometry={geometry} receiveShadow>
    <meshBasicMaterial vertexColors map={map||null} color={map?'#ffffff':page?.color||'#ba976e'}/>
   </mesh>
   <mesh geometry={geometry} position-z={.0022} receiveShadow raycast={()=>{}}>
    <shadowMaterial transparent opacity={.33} color="#301008" depthWrite={false} polygonOffset polygonOffsetFactor={-1}/>
   </mesh>
 </group>
}

const divisions=54,rows=10
// Integrate the local direction along a leaf. Keeping each segment the same length
// lets the outer edge curl behind the spine without stretching the photographs.
export function TurningLeaf({progress,front,back,cover}:{progress:RefObject<number>;front:Side;back:Side;cover:boolean}){
 const geo=useMemo(()=>{
   const g=new T.PlaneGeometry(W,H,divisions,rows)
   const col=new T.BufferAttribute(new Float32Array(g.getAttribute('position').count*3),3)
   g.setAttribute('color',col)
   return g
 },[])
 const rev=useMemo(()=>{
   const g=geo.clone(),uv=g.getAttribute('uv')
   for(let i=0;i<uv.count;i++)uv.setX(i,1-uv.getX(i))
   g.setAttribute('position',geo.getAttribute('position'))
   g.setAttribute('color',geo.getAttribute('color'))
   return g
 },[geo])
 const previous=useRef(-1)
 useFrame(()=>{
   const p=progress.current
   if(p===previous.current)return
   previous.current=p
   const pos=geo.getAttribute('position'),color=geo.getAttribute('color')
   const phase=Math.sin(p*Math.PI)
   for(let row=0;row<=rows;row++){
     const y=(.5-row/rows)*H
     let x=.028*Math.cos(p*Math.PI),z=.023
     for(let i=0;i<=divisions;i++){
       const u=i/divisions
       const bend=cover?.075:1.16
       const a=Math.PI*p+phase*bend*(.45-u+.068*y)
       if(i){x+=Math.cos(a)*W/divisions;z+=Math.sin(a)*W/divisions}
       const k=row*(divisions+1)+i
       pos.setXYZ(k,x,y,z)
       const shade=(.93-.23*phase+.12*Math.sin(u*5)*phase)*(1-.26*Math.exp(-u*21))
       color.setXYZ(k,shade,shade,shade)
     }
   }
   pos.needsUpdate=true;color.needsUpdate=true
   geo.computeVertexNormals()
   rev.setAttribute('normal',geo.getAttribute('normal'))
 })
 return <group>
   <mesh geometry={geo} frustumCulled={false} castShadow>
    <meshBasicMaterial vertexColors map={front.map||null} color={front.map?'#ffffff':front.page?.color||'#cca77d'}/>
   </mesh>
   <mesh geometry={rev} frustumCulled={false}>
    <meshBasicMaterial vertexColors side={T.BackSide} map={back.map||null} color={back.map?'#ffffff':back.page?.color||'#cca77d'}/>
   </mesh>
 </group>
}
