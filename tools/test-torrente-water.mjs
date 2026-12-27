import assert from 'node:assert/strict'
import {advance,drops,fresh,step,catchAt,exitAt,strokeDuration,speedOf} from '../src/torrente/course.mjs'
import {buoyancy,surfaceLevel} from '../src/torrente/waves.mjs'
import {lastRun} from '../src/torrente/review.js'

const drift=fresh(),rower=fresh()
assert.equal(speedOf(rower),0)
for(let i=0;i<4/step;i++){
 const last=rower.speed
 advance(drift,{},step)
 advance(rower,{paddle:true},step)
 assert.ok(rower.speed-last<=step*2.47)
 if(rower.t<catchAt)assert.equal(rower.speed,drift.speed)
}
assert.ok(speedOf(rower)>speedOf(drift)&&speedOf(rower)*3.6<25)
console.log('A los 4 s, km/h a la deriva y remando',...[drift,rower].map(f=>(speedOf(f)*3.6).toFixed(1)))
for(const side of [-1,1]){
 const p=fresh(),events=[]
 for(let i=0;i<1/step;i++){
  advance(p,{side,paddle:i===0},step,e=>events.push(e))
  const age=strokeDuration-p.stroke
  assert.equal(p.boost>0,age>catchAt&&age<exitAt)
 }
 assert.deepEqual(events,['stroke'])
 assert.ok(side*p.u<0)
}
function recover(turn,paddle){
 const f=fresh(),events=[]
 for(let i=0;i<15/step;i++){
  advance(f,{turn:f.hit?0:turn,paddle:!!f.hit&&paddle},step,e=>events.push(e))
  if(f.hit&&!f.spill)break
 }
 assert.equal(f.spill,0)
 assert.deepEqual(events,['bank','splash','surface'])
 return f.t-f.spillAt
}
const quick=[-1,1].map(d=>recover(d,true)),help=[-1,1].map(d=>recover(d,false))
assert.ok(quick[0]>3&&quick[1]>quick[0]&&help[1]>help[0])
assert.ok(help.every((time,i)=>time>quick[i]+1))
console.log('Recuperación en segundos con esfuerzo y con ayuda',...[...quick,...help].map(t=>t.toFixed(2)))

function rms(start){
 let power=0
 for(let i=0;i<1200;i++)power+=surfaceLevel(0,start+i/30,i/60)**2
 return Math.sqrt(power/1200)
}
assert.ok(rms(8)>4*rms(990))
const hull=({heave,pitch,roll,up,spin,bankRate})=>[heave,pitch,roll,up,spin,bankRate]
const f=fresh(49),start=hull(f)
assert.ok(start.some(v=>Math.abs(v)>.01))
Object.assign(f,{pitch:.2,up:2,heave:.5})
buoyancy(f,0,true)
assert.deepEqual(hull(f),start)

// The same fixed steps must give the same hull, spray and lens state,
// including the first water contact, at every display refresh rate.
function run(hz){
 const f=fresh(2100),history=[]
 for(let i=0;i<hz*10;i++){
  for(let j=0;j<120/hz;j++)advance(f,{paddle:true},step)
  if((i+1)%(hz/30)===0)history.push([...hull(f),f.y,f.wet,f.film,f.sprayAt,f.pressure,f.airGap])
 }
 return history
}
const reference=run(120)
for(const hz of [30,60])assert.deepEqual(run(hz),reference)

function jump(lip,height,input){
 const f=fresh(lip-24),tape=lastRun()
 let airTime=0,highest=0,landed=0,rebound=0,peak=0,distance=0,jumps=0,lands=0
 for(let i=0;i<1800;i++){
  const speed=f.speed
  advance(f,input,step,event=>{
   if(event==='jump')jumps++
   if(event!=='land')return
   lands++
   landed=f.t;peak=f.force;distance=f.s-lip
   assert.equal(f.air,null)
   assert.ok(f.speed<speed&&f.up<0&&f.pressure>.3)
   assert.ok(f.film>0&&f.wet>.1)
   assert.equal(f.sprayAt,f.t)
   assert.equal(f.sprayS,f.s)
  })
  tape.add(f)
  for(const n of [...hull(f),f.wet,f.film,f.speed,f.y,f.airGap])assert.ok(Number.isFinite(n))
  if(f.air){
   const a=f.air
   airTime=a.t
   assert.equal(f.heave,0)
   assert.equal(f.pressure+f.leftWash+f.rightWash,0)
   assert.ok(Math.abs(f.y-(a.start+a.vy*a.t-9.81*a.t*a.t/2))<1e-6)
   assert.ok(Math.abs(f.airSpeed-(a.vy-9.81*a.t))<1e-6)
   highest=Math.max(highest,f.airGap)
  }
  if(landed){
   rebound=Math.max(rebound,f.up)
   if(f.t-landed>.43)break
  }
 }
 assert.equal(jumps,1);assert.equal(lands,1)
 assert.ok(highest>height*.76&&highest<height+2)
 assert.ok(rebound>.3&&rebound<=2.52)
 assert.ok(f.film<peak*.5)
 const landingInTape=landed-(f.t-tape.duration)
 assert.ok(tape.at(landingInTape-.2).air)
 const impact=tape.at(landingInTape+.01)
 assert.ok(!impact.air&&impact.up<0&&impact.sprayAt===landed)
 assert.deepEqual(hull(tape.at(tape.duration)),hull(f))
 return {airTime,distance,peak}
}
let fall
for(const [lip,h] of drops){
 const slow=jump(lip,h,{brake:true}),drift=jump(lip,h,{}),fast=jump(lip,h,{paddle:true})
 assert.ok(slow.distance<drift.distance&&drift.distance<fast.distance)
 if(h===21)assert.ok(drift.airTime>1.95&&drift.peak>fall.peak)
 if(h===6)fall=drift
 console.log(h+' m, '+drift.airTime.toFixed(2)+' s de vuelo. Alcances en metros',...[slow,drift,fast].map(x=>x.distance.toFixed(2)))
}
console.log('Flotación, gravedad, contacto, rebote, humedad y repetición verificados a 30, 60 y 120 Hz.')

// Oblique contacts, opposite banks, repeated braking and long drifts must
// finish the course without skipping a fall or injecting invalid impulses.
for(let i=0;i<8;i++){
 const f=fresh()
 let jumps=0,lands=0
 for(let n=1;n<=120000&&!f.done;n++){
  const turn=i<2?0:i<5?i-3:Math.sin(.023*n*i)
  advance(f,{brake:i===1||i>4&&n%420<87,turn,paddle:i!==1},step,event=>{
   if(event==='jump')jumps++
   if(event==='land')lands++
  })
  assert.ok(Object.values(f).every(x=>typeof x!=='number'||Number.isFinite(x)))
  assert.ok(f.speed>0&&f.wet>=0&&f.wet<=1&&Math.abs(f.heave)<1)
 }
 assert.ok(f.done)
 assert.equal(jumps,drops.length);assert.equal(lands,jumps)
}
console.log('Ocho recorridos extremos, 32 despegues y 32 aterrizajes.')
