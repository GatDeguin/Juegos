import assert from 'node:assert/strict'
import {run,controls} from './rasante-flight.mjs'
import {ghosts,atTime,split} from '../src/rasante/ghost.mjs'
import {dt} from '../src/rasante/flight.mjs'
const memory=new Map(),storage={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)}
const book=ghosts(storage)
for(const id of ['ice','valley']){
 const normal=run(id)
 const fast=run(id,false,(s,o)=>({...controls(s,o),dive:+(s>1375&&s<1495)}))
 assert(fast.f.done&&fast.f.t<normal.f.t)
 assert(!book.get(id))
 assert(book.save(normal.f,normal.frames))
 assert(book.save(fast.f,fast.frames))
 assert(!book.save(normal.f,normal.frames))
 assert(!book.save({...fast.f,pass:1,t:1},fast.frames))
 assert(!book.save({...fast.f,crashes:1,t:1},fast.frames))
 const track=ghosts(storage).get(id)
 assert.equal(track.time,fast.f.t)
 assert.equal(atTime(track,track.time+.01),null)
 assert.equal(split(track,fast.f),0)
 let drift=0,error=0
 for(let i=0;i<fast.frames.length;i++){
  const a=fast.frames[i],b=atTime(track,i*dt)
  drift=Math.max(drift,Math.hypot(a.x-b.x,a.s-b.s,a.y-b.y))
  error=Math.max(error,Math.abs(split(track,{...a,penalty:0})))
 }
 assert(drift<.023&&error<.002)
 assert(split(track,normal.f)>.2)
 assert(split(track,{...fast.f,penalty:2})>=1.999)
 const key=[...memory.keys()].find(k=>k.endsWith(id))
 const data=memory.get(key)
 assert(!/landmark|image|camera|webcam|video|data:|inputs/i.test(data))
 assert(data.length<100000)
 memory.set(key,'{')
 assert(!ghosts(storage).get(id))
 memory.set(key,data)
 const backup=ghosts({getItem(){throw Error()},setItem(){throw Error()}})
 assert(backup.save(fast.f,fast.frames)&&backup.get(id))
 console.log(id,{bytes:data.length,drift,error,delta:split(track,normal.f)})
}
