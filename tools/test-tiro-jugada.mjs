import assert from 'node:assert/strict'
import {Vector3 as V} from 'three-tenis'
import {replayHands} from '../src/tiro-manos.js'
import {canPlay,secondBall,inContest,fieldPlan} from '../src/tiro-lectura.js'
import {physique,pursue,stride} from '../src/tiro-marcha.js'

const lm=Array.from({length:33},()=>({visibility:.99,x:.5,y:.24}))
lm[11].x=.41;lm[12].x=.59
lm[15].y=lm[16].y=.08
for(const hz of [10,15,30,60,120]){
 const sensor=replayHands(),dt=1000/hz
 let fired=0
 const observe=(start,duration,live=true)=>{
  for(let i=0;i*dt<duration;i++)if(sensor.sample(lm,start+i*dt,live,16/9))fired++
 }
 observe(0,1200,false);observe(1200,355)
 assert.equal(fired,0)
 observe(1900,425)
 assert.equal(fired,0)
 lm[15].visibility=.17;observe(2400,670)
 lm[15].visibility=.99;observe(3100,2000)
 assert.equal(fired,1);assert.ok(sensor.locked)
 lm[15].visibility=.1;observe(5300,500);lm[15].visibility=.99
 observe(5900,800)
 assert.ok(sensor.locked)
 lm[16].y=.43;observe(6800,400,false);lm[16].y=.08
 assert.ok(!sensor.locked);observe(7250,990)
 assert.equal(fired,2)
}
const at=(x,z,red=false)=>({p:new V(x,0,z),home:new V(x,0,z),velocity:new V(),red,reach:.92})
const owner=at(6,3.6),mate=at(.1,6),defender=at(-2,4,true),field=[owner,mate,defender]
owner.role='rebote'
const ball={p:new V(6,.12,3.2),v:new V(-1,0,.5)}
const hit={vn:4.6,part:'foot',normal:new V(-.98,0,.2).normalize()}
const gk={x:2,z:1,vx:0}
const pass=secondBall(owner,hit,ball,gk,field)
assert.equal(pass.label,'Pase atrás');assert.equal(pass.mate,mate)
assert.ok(pass.impulse.x<0&&pass.impulse.z>0)
defender.p.set(3,0,4.6)
assert.notEqual(secondBall(owner,hit,ball,gk,field)?.label,'Pase atrás')
const f={block:true,touches:1,lastTouch:4,contactAge:4,stillAt:4.2}
owner.playedAt=4
assert.equal(canPlay(f,owner,4.16),false)
assert.equal(canPlay(f,mate,4.16),true)
assert.equal(canPlay(f,owner,4.46),true)
assert.ok(inContest(f,field,ball.p,0,4.68))
assert.ok(!inContest(f,field,ball.p,0,5.56))
assert.ok(!inContest(f,field,ball.p,2,7.65))
assert.ok(!canPlay({...f,goal:true},mate,4.65))
assert.ok(!canPlay({...f,touches:5},mate,4.65))
const roles=fieldPlan(field,[-1,-1,0],ball.p,ball.v,'libre',1,'normal',null,4.46,true)
assert.deepEqual(roles.map(o=>o.role),['rebote','segundo palo','despeje'])
const profiles=Array.from({length:12},(_,i)=>physique(i+1))
const span=profiles.map(m=>m.thigh+m.shin+m.spine)
assert.ok(Math.max(...span)-Math.min(...span)>.095)
const pos=[30,60,120].map(hz=>{
 const o={...at(0,0),shape:profiles[3]},dt=1/hz
 const forward=new V(0,0,-1),right=new V(1,0,0)
 for(let i=0;i<3*hz;i++){
  const before=o.velocity.clone()
  const pace=pursue(o,i<hz?new V(0,0,-9):new V(7,0,2),5.56,dt)
  assert.ok(o.velocity.distanceTo(before)<=11.801*dt)
  const pose=stride(o,o.p,forward,right,pace,dt,i*dt)
  assert.ok(pose.pel.y>.68&&pose.pel.y<1.03)
  assert.ok(pose.fl.y>=.079&&pose.fr.y>=.079)
 }
 return o.p
})
assert.ok(pos[0].distanceTo(pos[2])<.17)
console.log('Gesto de repetición a 10–120 Hz, pase atrás con y sin marca, disputa, velocidades y cambio de dirección OK')
