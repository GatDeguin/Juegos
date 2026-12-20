// Comprobar la pisada con el mismo integrador a 30, 60 y 120 Hz.
import assert from 'node:assert/strict'
import {Vector3 as V} from 'three'
import {stride} from '../src/tiro-marcha.js'
import {race,handoff,parryAway,defendCross} from '../src/tiro-lectura.js'

const front=new V(0,0,-1),right=new V(1,0,0)
function run(hz,speed,dir=front){
 const dt=1/hz,p=new V(),o={ph:1.28,velocity:dir.clone().multiplyScalar(speed)}
 let n=0,slip=0,planted=0,flight=0,height=0,turn=0
 for(let i=0;i<hz*3;i++){
  const old=o.motion?.fl,held=old?.contact,was=old?.foot.clone()
  p.addScaledVector(dir,speed*dt)
  const pose=stride(o,p,front,right,speed,dt,i*dt,null,()=>n++)
  const m=o.motion
  const k=m.fl.foot
  for(const q of Object.values(pose)){
   assert.ok(q.toArray().every(Number.isFinite))
  }
  assert.ok(Math.abs(m.fl.toe.length()-1)<1e-6)
  if(m.fl.contact&&k.y<.09)planted++
  if(held&&m.fl.contact&&k.y<.09){
   slip=Math.max(slip,Math.hypot(k.x-was.x,k.z-was.z))
  }
  if(!m.fl.contact&&!m.fr.contact)flight++
  height=Math.max(height,k.y)
  turn=Math.max(turn,pose.pfwd.angleTo(pose.fwd))
  assert.ok(k.y>=.078&&pose.pel.distanceTo(k)<1.05)
 }
 return {n,slip,planted,flight,height,turn}
}
for(const hz of [30,60,120]){
 const idle=run(hz,0),jog=run(hz,1.6),dash=run(hz,5.9),side=run(hz,2.3,right)
 assert.equal(idle.n,0)
 assert.ok(jog.n>=4&&jog.n<dash.n)
 assert.ok(side.n>jog.n&&side.slip<.001)
 assert.ok(dash.n>=10&&dash.n<=12&&dash.planted>=.54*hz&&dash.flight>0)
 assert.ok(dash.height>.28&&dash.height<.47&&dash.turn>.24)
 assert.ok(dash.slip<.001&&jog.slip<.001,JSON.stringify({jog,dash}))
 console.log(hz+' Hz',jog.n,'apoyos de marcha,',dash.n,'de carrera, deslizamiento máximo en apoyo',Math.round(dash.slip*1000),'mm')
}
const field=[[-2,7],[2,7],[2,6],[-2,6]].map(([x,z],i)=>({red:i>1,p:new V(x,0,z),velocity:new V()}))
const marks=[-1,-1,0,1]
assert.equal(handoff(field,marks,.22,0),false)
assert.ok(handoff(field,marks,1,0))
assert.deepEqual(marks,[-1,-1,1,0])
assert.equal(handoff(field,marks,1.8,1),false)
const shot=new V(.2,.1,7)
field[0].velocity.x=5;field[1].velocity.x=4
assert.equal(race(field,false,shot,new V(),1).winner,0)
const palm={part:'hand',normal:new V(0,0,1),vn:17}
const v=new V(0,1,8),before=v.length()
assert.equal(parryAway(shot,v,{...palm,part:'head'},field,'normal',false),false)
assert.ok(parryAway(shot,v,palm,field,'normal',false))
assert.ok(Math.abs(v.length()-before)<1e-7&&Math.abs(v.x)>1)
const come=y=>defendCross(new V(2,y,7),new V(-10,0,0),shot,0,'normal')
assert.ok(come(1).z>come(4).z&&come(1).prepare)
console.log('Relevos de marca, carreras al rebote, salida ante centros y conservación de energía en el rechazo OK')
