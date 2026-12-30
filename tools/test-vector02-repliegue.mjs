import assert from 'node:assert/strict'
import {Mission} from '../src/vector02/mission.js'
import {checkpoint} from '../src/vector02/case.js'
import {redoubt} from '../src/vector02/redoubt.js'
import {handControls} from '../src/vector02/input.js'
import {postX} from '../src/vector02/cover-run.js'

const aim={x:.46,y:.5}
function scene(hz,slot=0,reduced=false){
 const g=new Mission(checkpoint(0),{armory:3,slot,reduced},'practice',{waves:['g'],people:0})
 const step=(frames,input={})=>{
   for(let i=0;i<frames;i++)g.update(1/hz,{aim,swap:-1,covered:true,...input})
 }
 g.shutdown=12
 step(2.24*hz)
 g.events.length=0
 return {g,step}
}
for(const hz of [30,60,120])for(const slot of [0,1,2,3]){
 const {g,step}=scene(hz,slot)
 // Aislar el arma sin concluir el sector al acertar el tiro de prueba.
 g.trace=()=>null
 const start=g.ammo[g.weapon]
 step(1,{blind:true,aim:{x:.99,y:.99}})
 step(Math.ceil(hz*.39),{aim:{x:.01,y:.01}})
 const shots=g.events.filter(e=>e.name==='shot')
 assert.equal(shots.length,slot===1?3:1)
 assert.equal(g.ammo[g.weapon],start-shots.length)
 assert.ok(shots.every(e=>e.blind&&Math.abs(e.point.x-.5)<.18&&Math.abs(e.point.y-.43)<.14))
 assert.equal(new Set(shots.map(s=>s.point.x)).size,shots.length)
 assert.ok(g.cover>.99&&g.camera.y<1)
 step(hz*1.5)
 assert.equal(g.ammo[g.weapon],start)
 step(hz*.32,{lost:true,blind:true})
 assert.equal(g.file.shots,shots.length)
}
{
 const {g,step}=scene(60)
 g.trace=()=>({u:{friend:true}})
 step(10,{blind:true})
 assert.equal(g.file.shots,0)
 assert.equal(g.file.mistakes,0)
 assert.ok(g.message.includes('Civil'))
}
let pieces=0
for(const reduced of [false,true]){
 const {g,step}=scene(60,0,reduced)
 const guard=redoubt(g,1)
 for(let serial=0;serial<7;serial++){
   const b=g.plate
   const start=postX(g),old=g.camera.x
   const model=guard.posts.find(p=>p.node.position.x===start)
   assert.equal(model.plate.hp,10)
   for(let k=0;k<10;k++){
     g.damage({pressure:true,age:.32,duration:.32,x:1,y:1.7,z:-7,endX:.1,strikeX:Math.sin(k*2.4)*.46})
     const hit=g.events.find(e=>e.name==='block')
     assert.equal(hit.post,serial);assert.equal(hit.left,9-k);assert.equal(hit.shatter,k===9)
     const point=guard.dent(hit)
     assert.ok(Number.isFinite(point.length()))
     g.events.length=0
   }
   assert.equal(model.plate.hp,0)
   assert.equal(b.serial,serial+1)
   const geo=model.skin.children[0].geometry.attributes.position
   const initial=geo.array.slice()
   let last=0
   for(let k=1;k<=105;k++){
     // Conservar la prueba determinista mientras se repone el carril.
     g.shutdown=3
     step(1,{blind:k===2&&!reduced})
     guard.update(g)
     const dist=Math.abs(g.camera.x-old)
     assert.ok(dist+.0001>=last)
     last=dist
     if(k===9&&!reduced){
       assert.ok(last>0&&last<Math.abs(b.to-start))
       assert.ok(initial.some((v,i)=>Math.abs(geo.array[i]-v)>.01))
       pieces+=geo.count
     }
   }
   assert.equal(g.file.shots,0)
   assert.equal(b.x,postX(g));assert.notEqual(b.x,start)
   assert.equal(g.hp,g.maxHP)
 }
 guard.dispose()
}
// Dos manos, orden de detección alternado. La pinza sin armar no dispara.
function pose(kind,x){
 const points=Array.from({length:21},()=>({x,y:.5}))
 points[0].y=.62
 for(const j of [5,9,13,17]){
  for(let a=0;a<4;a++)points[j+a]={x:x+(j-11)*.008,y:.5-a*.035}
  if(kind==='fist')points[j+3].y=.57
 }
 if(kind==='pinch')points[4]=points[8]
 return {points}
}
const hand=handControls()
let time=0
function read(main,other,frames){
 for(let i=0;i<frames;i++){
   const input=[pose(main,.47)]
   if(other)input.push(pose(other,.75))
   hand.detect(i%2?input.reverse():input,4/3,time+=33)
 }
 return hand.poll(time)
}
assert.ok(read('open',null,12).calibrated)
assert.ok(read('fist',null,4).covered)
assert.ok(!read('fist','pinch',4).blind)
assert.ok(!read('fist','open',4).blind)
const trigger=read('fist','pinch',3)
assert.ok(trigger.covered&&trigger.blind&&!trigger.fire&&!trigger.select)
assert.ok(!read('fist',null,2).blind)
assert.ok(!hand.poll(time+400).blind)
console.log('Tiro a ciegas, recarga, seguro, gestos y 14 desplazamientos',pieces,'vértices en rotura')
