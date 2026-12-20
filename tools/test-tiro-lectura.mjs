import assert from 'node:assert/strict'
import {Vector3 as V} from 'three-tenis'
import {
 setPiece,freeKickNames,tendency,wallRole,goalRead,watchFlight,chooseSave,
 assignMarks,fieldPlan,secondBall,finishLane,footSample,interpretKick
} from '../src/tiro-lectura.js'
import {Match} from '../src/tiro-partido.js'

assert.equal(freeKickNames.length,12)
for(const diff of ['facil','normal','crack']){
 for(const [kind,count] of [['libre',12],['larga',6],['lateral',6]]){
  const spots=new Set()
  for(let i=1;i<=count;i++){
   const right=setPiece(kind,i,0,diff,1),left=setPiece(kind,i,0,diff,-1)
   assert.deepEqual({...right,x:-right.x},left)
   assert.ok(right.n>=1&&right.n<=5&&right.z>0)
   spots.add([right.x,right.z].join())
  }
  assert.equal(spots.size,count)
 }
}
const game=new Match([{},{}])
game.active.history.push({x:-2.85,low:true},{x:-3.11,low:true})
const bias=tendency(game.active.history)
assert.ok(bias.side<-.8&&bias.low)
assert.equal(wallRole('salto',2,4,bias),'suelo')
assert.equal(wallRole('mixta',3,4,bias),'cierre')
game.advance(3)
assert.deepEqual(tendency(game.active.history),{side:0,low:false})
const read=(level,screen=0)=>goalRead(level,'libre',screen,bias,.2,false)
assert.ok(read('facil').delay>read('normal').delay&&read('normal').delay>read('crack').delay)
assert.ok(read('normal',.08).delay>read('normal').delay)
assert.ok(read('crack').interval<read('facil').interval)
assert.equal(chooseSave(2,.86,.9,4,false),'track')
assert.equal(chooseSave(2,.86,.29,4,false),'dive')
assert.equal(chooseSave(.21,1.05,.23,4,false),'set')
assert.equal(chooseSave(.14,2.23,.3,4,false),'jump')
assert.equal(chooseSave(-1.2,.24,.2,4,true),'collapse')
const obs={}
const watch=(t,x,speed)=>watchFlight(obs,new V(x,1,19-t*25),new V(x,-t*9.81,-speed),t,9.81,.054,.11)
assert.equal(watch(0,0,25).length(),0)
assert.ok(watch(.08,-.43,25).y>1)
assert.equal(watch(.16,.1,5).length(),0)
const players=[[-5,8],[0,8],[5,8],[-4,7],[1,7],[4,7],[-1,4]].map(([x,z],i)=>({
 p:new V(x,0,z),home:new V(x,0,z),red:i>=3
}))
const marks=assignMarks(players)
assert.deepEqual(marks.filter(i=>i>=0).sort(),[0,1,2])
const b=new V(.5,.25,6),v=new V(1,.4,5)
const orders=fieldPlan(players,marks,b,v,'libre',1,'normal',null,.8,true)
assert.equal(orders.filter(o=>o.role==='despeje').length,1)
assert.equal(orders.filter(o=>o.role==='rebote').length,1)
const gk={x:0,z:1,vx:2}
assert.ok(finishLane(b,gk,[],1)<0)
assert.ok(finishLane(b,gk,[{red:true,p:new V(-1.08,0,3)}],1)>0)

for(const role of ['despeje','rebote']){
 const player={role,p:b,reach:.94},ball={p:b,v},sign=role==='despeje'?1:-1
 const hit={part:'foot',vn:4,normal:new V(0,0,sign)}
 const action=secondBall(player,hit,ball,gk,players)
 assert.ok(action.impulse.z*sign>3)
 assert.equal(secondBall(player,{...hit,part:'leg'},ball,gk,players),null)
 assert.equal(secondBall(player,{...hit,normal:hit.normal.negate()},ball,gk,players),null)
}
const lm=Array.from({length:33},()=>({x:.5,y:.5,visibility:1}))
const wl=lm.map(()=>({x:0,y:.7,z:0}))
lm[27].y=.86;lm[28].y=.69;wl[32].z=-.16;wl[32].x=-.143
const sample=()=>footSample(lm,wl,'R',1.5,.3,1.2)
const gesture=(s,auto=true)=>interpretKick({side:'R',ankle:true,peak:11,lift:.73,swing:.07,samples:[s,s]},5,'empeine',auto)
const clean=gesture(sample())
assert.equal(clean.kind,'interior')
assert.equal(gesture(sample(),false).kind,'empeine')
lm[27].y=.72
assert.ok(gesture(sample()).power<clean.power)
lm[32].visibility=.32
assert.equal(gesture(sample()).reliable,false)
assert.equal(gesture(sample()).kind,'empeine')
console.log('Tiro Libre OK · 24 posiciones espejadas por dificultad, memoria individual, lecturas, marcas, elección de remate, apoyo y oclusión')
