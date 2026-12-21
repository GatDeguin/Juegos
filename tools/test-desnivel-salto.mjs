import assert from 'node:assert/strict'
import {createRace,step,elevation,lip,catchAt} from '../src/desnivel/race.mjs'

export function attempt(at,speed=19.8,x=0){
 const r={...createRace(),s:723,x,v:speed,y:elevation(723)}
 let sent=null,load=null,exit=null,land=null,crank=null,rotated=false
 for(let i=0;i<1000&&!r.reset&&r.s<789;i++){
   const jump=r.s>=at&&sent===null
   if(jump)sent=r.t
   const event=step(r,{turn:0,brake:0,go:speed>10?1:0,jump},1/120)
   if(load===null&&r.load>0)load=r.t
   if(event==='jump')exit={time:r.t,s:r.s}
   if(r.air){if(crank===null)crank=r.crank;else if(crank!==r.crank)rotated=true}
   if(event==='land')land=r.s
 }
 return {at,speed,x,sent,load,exit,land,rotated,falls:r.falls,reason:r.reset?r.warning:''}
}
const cases=[[726],[733],[743],[745],[Infinity],[733,7],[Infinity,18,-3],[733,17,1.8],[723]]
const results=cases.map(args=>attempt(...args))
console.log(JSON.stringify(results,null,2))
for(const i of [0,1,2,7]){
 const a=results[i]
 assert.ok(a.exit&&a.exit.s>=lip&&a.exit.s<lip+.18&&a.land>=catchAt&&!a.falls)
 assert.ok(a.load!==null&&a.load-a.sent<.01)
 assert.equal(a.rotated,false)
}
for(const i of [3,4,5,8])assert.equal(results[i].falls,1)
assert.equal(results[6].falls,0)
