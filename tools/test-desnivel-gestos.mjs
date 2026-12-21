// Numerical checks operate on measurements, not real-world camera recordings.
import assert from 'node:assert/strict'
import {RiderPose} from '../src/desnivel/pose.mjs'
const neutral={depth:0,tilt:0,lean:0,l:.92,r:.92,size:.7,shoulder:.22,hip:.50,hands:-.15,rest:-.18}
const tests=[]
function rig(hz=30,learn=true){
 const p=new RiderPose({confirmJump:true})
 let now=100,frame=0
 const send=(v={},n=1)=>{
   const list=[]
   for(let i=0;i<n;i++){
     frame++;now+=1000/hz
     const overrides=typeof v==='function'?v(frame):v
     p.feed(overrides===null?null:{...neutral,...overrides},now)
     list.push(p.take(now))
   }
   return list
 }
 if(learn)send({},Math.ceil(hz*1.45))
 return {p,send}
}
const which=process.argv[2]||'all'
function check(n,label,actual,pass){
 if(which==='all'||Number(which)===n)tests.push({n,label,actual:typeof actual==='number'?+actual.toFixed(5):actual,pass:pass(actual)})
}
for(const hz of [12,15,24,30,60]){
 const a=rig(hz,false)
 a.send(i=>({depth:.47*Math.sin(i*6.28/hz),tilt:.14*Math.sin(i*5/hz)}),2*hz)
 check(8,'evitar centro en movimiento '+hz,!!a.p.neutral,x=>!x)
 const b=rig(hz,false)
 b.send(i=>({depth:.05*Math.sin(i*1.45),tilt:.012*Math.sin(i*.97),hip:.5+.003*Math.cos(i)}),Math.ceil(hz*1.5))
 check(8,'centro con ruido '+hz,!!b.p.neutral,Boolean)
 const c=rig(hz,false)
 c.send(i=>({depth:i===5?1.64:0}),2*hz)
 check(8,'desvío por muestra atípica '+hz,Math.abs(c.p.neutral?.depth??1),x=>x<.005)
}
for(const mode of ['auto','depth','tilt']){
 const {p,send}=rig();p.mode=mode
 const jitter=send(i=>({depth:Math.sin(i*.77)*.155,tilt:.054*Math.cos(i*.735)}),120)
 const rms=Math.sqrt(jitter.reduce((a,v)=>a+v.turn**2,0)/jitter.length)
 check(9,mode+' ruido RMS',rms,x=>x<.004)
 for(const dir of [1,-1]){
  const frames=send({depth:.89*dir,tilt:.197*dir},10)
  check(9,mode+' cuadros para girar '+dir,frames.findIndex(f=>f.turn*dir>.65)+1,x=>x>0&&x<=3)
  check(9,mode+' amplitud '+dir,frames.at(-1).turn*dir,x=>x>.87)
 }
 check(9,mode+' centro a los 133 ms',Math.abs(send({},4).at(-1).turn),x=>x<.1)
}
for(const dir of [1,-1]){
 const {send}=rig()
 check(9,'giro por profundidad con muñecas oblicuas '+dir,send({depth:.89*dir,tilt:-.108*dir},9).at(-1).turn*dir,x=>x>.55)
 check(9,'giro suave solo con inclinación '+dir,send({tilt:.093*dir},10).at(-1).turn*dir,x=>x>.13)
}
{
 const {send}=rig()
 check(10,'un pie levantado',send({l:.77},15).at(-1).go,x=>x<.02)
 check(10,'flexión corta',send({hip:.536,shoulder:.257},12).at(-1).go,x=>x>.35)
 const brake=send({hip:.543,shoulder:.261,lean:.29},12).at(-1)
 check(10,'freno con rodillas flexionadas',brake.brake,x=>x>.77)
 check(10,'aceleración al frenar',brake.go,x=>x<.03)
 send({},16)
 const disturbance=send({lean:.39},1)[0]
 check(10,'ruido de profundidad de un cuadro',disturbance.brake,x=>x<.05)
 const intentional=send({lean:.36},4)
 check(10,'freno voluntario en 167 ms',intentional.at(-1).brake,x=>x>.85)
}
for(const hz of [15,24,30,60]){
 const {send}=rig(hz)
 const count=xs=>xs.filter(x=>x.jump).length
  const drift=send({hip:.489,l:.875,r:.875,lean:.16},Math.ceil(hz/2))
  check(11,'frenar con desplazamiento aparente de los tobillos '+hz,count(drift),x=>x===0)
  send({},hz/2)
  const turn=send({hip:.498,shoulder:.237,l:.878,r:.88,lean:-.14,tilt:.12},hz/2)
  check(10,'giro aislado sin gas '+hz,turn.at(-1).go,x=>x<.12)
  send({},hz/2)
 const planted=send({hip:.556},hz/2).concat(send({hip:.489},hz/2))
 check(11,'erguirse '+hz,count(planted),x=>x===0)
 const airborne={hip:.461,l:.849,r:.85}
 check(11,'un cuadro erróneo '+hz,count([...send(airborne),...send({},hz/2)]),x=>x===0)
 const fromCrouch=[...send({hip:.567},hz/2),...send(null),...send({hip:.51,l:.85,r:.85},Math.ceil(.22*hz)),...send({},hz/2)]
 check(11,'desde flexión sin un cuadro '+hz,count(fromCrouch),x=>x===1)
 const flight=send(airborne,hz/2)
 check(11,'otro salto '+hz,count(flight),x=>x===1)
 check(11,'muestras para confirmar '+hz,flight.findIndex(x=>x.jump)+1,x=>x>0&&x<=2)
 send({},hz/2);send(null,Math.ceil(hz*.5))
 check(11,'recuperar en el aire '+hz,count(send(airborne,5)),x=>x===0)
}
console.log(JSON.stringify(tests,null,2))
assert.deepEqual(tests.filter(t=>!t.pass).map(t=>t.label),[])
