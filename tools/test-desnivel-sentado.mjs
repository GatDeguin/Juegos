import assert from 'node:assert/strict'
import {RiderPose,measures} from '../src/desnivel/pose.mjs'
import {createRace,step} from '../src/desnivel/race.mjs'

const points=Array.from({length:25},()=>({x:.5,y:.3,z:0}))
for(const i of [23,24])points[i].y=.62
for(const i of [15,16])points[i].y=.414
points[11].x=.67;points[12].x=.33;points[15].x=.74;points[16].x=.26
assert.equal(measures(points),null)
const origin=measures(points,null,true)
for(const hz of [12,20,30,60]){
  const p=new RiderPose({confirmJump:true,seated:true})
  let t=100,n=0
  function send(m={},frames=1){
    let u
    for(let i=0;i<frames;i++){
      p.feed(m&&{...origin,...m},t+=1000/hz)
      u=p.take(t);if(u.jump)n++
    }
    return u
  }
  send({},hz*2)
  assert.ok(p.neutral)
  assert.ok(send({lean:-.36},hz).go>.97)
  assert.ok(send({lean:.37},hz).brake>.97)
  assert.ok(send({depth:-1},hz).turn<-.95)
  assert.ok(send({depth:1},hz).turn>.95)
  send({},hz)
  const down={hands:origin.hands-.12}
  send(down);send({},hz)
  send({...down,tilt:.14},hz*.23);send({},hz)
  send(down,hz*.2);send(null,hz);send({},hz)
  send(down,hz);send({},hz)
  assert.equal(n,0)
  send(down,hz*.2);send({},hz)
  assert.equal(n,1)
  console.log(hz,'Hz, postura sentada, impulso doble, falsos saltos y pérdida OK')
}
function run(fps){
  const r=createRace(true)
  for(let i=0;i<fps*7&&!r.done;i++)for(let j=0;j<120/fps;j++){
    const k=i*(120/fps)+j
    step(r,{turn:k<40?.21:k<84?-.18:0,go:1,brake:k<16?.35:0,jump:k===240},1/120)
  }
  assert.ok(r.done&&!r.falls&&r.best>15)
  return r
}
assert.deepEqual(run(30),run(60));assert.deepEqual(run(120),run(60))
console.log('Práctica con control equivalente a 30/60/120 Hz OK')
