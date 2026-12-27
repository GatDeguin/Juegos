import assert from 'node:assert/strict'
import {RideAudio,ridingSurface} from '../src/desnivel/audio.js'
import {createRace,step,half} from '../src/desnivel/race.mjs'

// Capture commands at the mixer boundary. This checks scheduling, not audibility.
const dt=1/120
const mix=new RideAudio()
mix.ctx={currentTime:0}
const calls=[]
mix.hit=(hz,duration,gain,pan,delay=0)=>calls.push({hz,gain,pan,delay})
mix.note=()=>{}
for(const side of [-1,1]){
 for(const s of [20,610]){
  const r=Object.assign(createRace(),{s,v:14,x:side*(half(s)-.02),vx:6*side})
  const events=[]
  const u={turn:side,go:0,jump:false,brake:0}
  for(let i=0;i<120;i++){
   const event=step(r,u,dt)
   if(event==='fall'||event==='slide'){
    events.push(event)
    calls.length=0
    mix.cue(event,r)
    assert.equal(Math.sign(calls[0].pan),event==='fall'?side:-side)
    if(event==='slide'){
     assert.ok(Math.abs(r.t-r.fall.at-r.fall.hit)<=dt+.00001)
     const wood=ridingSurface(r.s,r.x)==='wood'
     assert.equal(calls[0].hz,wood?284:330)
     const pulse=calls[0],last=calls.at(-1).delay
     calls.length=0
     mix.cue(event,{...r,v:19.8},.5)
     assert.ok(calls[0].gain>pulse.gain)
     assert.ok(Math.abs(calls.at(-1).delay-2*last)<1e-6)
     console.log({s,side,wood,at:r.t-r.fall.at,first:pulse.hz})
    }
   }
  }
  assert.deepEqual(events,['fall','slide'])
 }
}