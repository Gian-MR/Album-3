import {Component,useEffect,useRef,type ReactNode} from 'react'
import type {SceneProps} from '../scene/common'
import {paint} from '../album/draw'
import {resources} from '../album/paper'
import {W,H,hitTest} from '../album/model'

export class BookBoundary extends Component<{children:ReactNode;fallback:ReactNode},{failed:boolean}>{
 state={failed:false}
 static getDerivedStateFromError(){return {failed:true}}
 render(){return this.state.failed?this.props.fallback:this.props.children}
}
export function FlatBook({album,index,single,view,onReady,onFinish,onHit,move,highlight,reduce}:SceneProps){
 const ref=useRef<HTMLDivElement>(null)
 const closed=index===-1
 useEffect(()=>{
  let ignore=false
  const pages=closed?[album.cover]:album.pages.slice(index,index+(single?1:2))
  Promise.all(pages.map(async p=>{
   const c=document.createElement('canvas')
   c.width=W;c.height=H
   paint(c.getContext('2d')!,p,await resources(p),{trim:closed&&album.trim,highlight})
   c.onpointerdown=e=>{
     if(closed){onHit('cover');return}
     const item=hitTest(p.items.filter(i=>i.kind==='photo'&&i.asset),W*e.offsetX/c.clientWidth,H*e.offsetY/c.clientHeight)
     if(item)onHit(item.id)
   }
   return c
  })).then(nodes=>{
   if(!ignore&&ref.current){ref.current.replaceChildren(...nodes);onReady()}
  })
  return ()=>{ignore=true}
 },[album,index,single,highlight,onReady,onHit,closed])
 useEffect(()=>{
  if(!move)return
  const timer=setTimeout(onFinish,reduce?0:320)
  return ()=>clearTimeout(timer)
 },[onFinish,move,reduce])
 return <div className={'flat-book '+(closed?'closed ':'')+(move?'flipping':'')} style={{transform:'translate('+view.panX+'px,'+view.panY+'px) scale('+view.zoom+') rotateX('+view.tiltX+'rad) rotateY('+view.tiltY+'rad) rotate('+(closed?-5:0)+'deg)'}}>
 <div ref={ref}/>{closed&&<div className="flat-band" style={{backgroundColor:album.ribbon}}/>}</div>
}

