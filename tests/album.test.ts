import {describe,it,expect} from 'vitest'
import {createAlbum, createPage, layout, frame, matchMemories, memories, duplicatePage, hitTest, usedSources} from '../src/album/model'
describe('album document',()=>{
 it('changes the layout of a page without dropping existing photos or notes',()=>{
  let p=createPage('grid')
  p.items.forEach((item,i)=>{if(item.kind==='photo')item.asset={src:'image'+i,preview:'thumb'+i,kind:'image'}})
  const a=createAlbum();a.pages=[p]
  const before=usedSources(a)
  a.pages=[layout(p,'story')]
  expect(usedSources(a)).toEqual(before)
  expect(memories(a)).toHaveLength(4)
  expect(p.items).toHaveLength(4)
 })
 it('clones layers independently with new identities',()=>{
  const page=createPage('story'), other=duplicatePage(page)
  expect(other.id).not.toBe(page.id)
  expect(other.items[0].id).not.toBe(page.items[0].id)
 })
 it('uses page metadata when a print has no details and combines filters',()=>{
  const a=createAlbum()
  const p=a.pages[0]
  Object.assign(p,{date:'2026-06-26',place:'Boquerón'})
  const f=frame(30,90,100,90)
  f.asset={src:'a',preview:'b',kind:'video'}
  Object.assign(f,{title:'A swim',people:['Her','Him']})
  p.items=[f]
  expect(matchMemories(memories(a),{search:'boqueron',person:'Her',from:'2026-06-26',to:'2026-06-26',kind:'video'})).toHaveLength(1)
  expect(matchMemories(memories(a),{to:'2026-06-25'})).toHaveLength(0)
  expect(matchMemories(memories(a),{place:'Rincón'})).toHaveLength(0)
 })
 it('hit-tests rotated pictures in front-to-back order',()=>{
   const a=frame(0,0,100,100),b=frame(0,40,100,20,90)
   expect(hitTest([a,b],50,15)).toBe(b)
   expect(hitTest([a,b],10,50)).toBe(a)
 })
})
