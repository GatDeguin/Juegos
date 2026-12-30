import assert from 'node:assert/strict'
import {Mission} from '../src/vector02/mission.js'
import {checkpoint} from '../src/vector02/case.js'
import {pilot} from './vector02-pilot.mjs'

// Separar la presión de la habilidad del piloto. Ventana fija con Vector
// a cubierto, y otra partida donde apunta una vez por ráfaga de la V-9.
const cover={aim:{x:.5,y:.43},swap:-1,covered:true}
const measure=(route,i,level=1)=>{
 const g=new Mission(checkpoint(i,route),{level})
 let shots=0,collateral=0,off=0,simultaneous=0,first=Infinity
 for(let n=0;n<60*17;n++){
   g.update(1/60,cover)
   const firing=g.units.filter(u=>u.hp&&u.warn>.001)
   simultaneous=Math.max(simultaneous,firing.length)
   for(const e of g.events.splice(0)){
     if(e.name==='shatter'&&e.destroyed&&e.enemy)collateral++
     if(e.name!=='throw'||!e.p||e.p.stray)continue
     assert.ok(g.phase==='fight'&&!g.units[e.p.source].inside)
     first=Math.min(first,g.t)
     shots++
   }
   if(g.phase==='fight'&&g.danger<.55&&!g.projectiles.some(p=>!p.stray))off++
 }
 assert.ok(g.hp===[7,5,3][level]&&g.file.mistakes===0)
 return {shots,collateral,off,simultaneous,first}
}
for(const route of [1,2]){
 const counts=[],live=[],breaks=[]
 for(let i=0;i<30;i++){
   const g=new Mission(checkpoint(i,route),{armory:1,slot:1,level:1})
   const script=g.sector.waves
   if(!script.length)continue
   if(i<12)assert.ok(script.every(s=>s.length<=3))
   if(i>=27){
     const count=(s,c)=>s.split(c).length-1
     for(const [w,s] of script.slice(0,2).entries()){
       const nine=i===29||i===28&&w===1
       assert.equal(count(s,'g'),i===27&&!w?3:4)
       assert.equal(count(s,'h'),nine?3:2)
       assert.equal(count(s,'d'),2)
     }
   }
   let last=-100,aim=cover.aim,direct=0,broken=0
   for(let n=0;n<60*70&&['travel','fight'].includes(g.phase);n++){
     const input={aim:cover.aim,swap:-1,...pilot(g,route,false)}
     // El piloto suelta el gatillo tras el primer tiro. El blanco sigue
     // fijo hasta el siguiente pulso deliberado, incluso durante el triple.
     if(g.burst||n-last<45||g.cool>0){input.fire=false;input.aim=aim}
     else if(input.fire){last=n;aim=input.aim}
     g.update(1/60,input)
     for(const e of g.events.splice(0)){
       if(e.name==='throw'&&e.p&&!e.p.stray)direct++
       if(e.name==='shatter'&&e.destroyed&&e.enemy)broken++
     }
   }
   assert.ok(['task','clear'].includes(g.phase)&&!g.file.mistakes,g.sector.title)
   counts.push(script.join('').length);live.push(direct);breaks.push(broken)
 }
 const total=(a,l,r)=>a.slice(l,r).reduce((s,v)=>s+v,0)
 assert.ok(total(counts,-6)>2*total(counts,0,6))
 assert.ok(total(live,-6)>total(live,0,6)+10&&total(breaks,-6)>2)
 console.log({route,robots:total(counts,0),last:live.slice(-6),broken:breaks.slice(-6)})
}
for(const level of [0,1,2]){
 const values=[0,1,6,19,24,27,28,29].map(i=>measure(1,i,level))
 assert.ok(values.every(s=>s.first>2.4&&s.off>65&&s.simultaneous<=2))
 assert.ok(values.slice(-3).every(s=>s.shots>2*values[0].shots))
 console.log(level,values.map(s=>s.shots),values.map(s=>s.simultaneous))
}
// La vanguardia, las dos alas y el puesto elevado comparten una ventana
// real de combate. Ningún enemigo se cuenta mientras espera bajo el piso.
for(const hz of [30,60,120])for(const [i,wave] of [[28,1],[29,0],[29,1]]){
 const g=new Mission(checkpoint(i,1))
 if(wave){
   g.units.length=g.boxes.length=0
   for(const b of g.docks)b.unit=null
   g.wave=0;g.phase='fight';g.t=2;g.spawn()
 }
 let together=0
 for(let j=0;j<hz*9;j++){
   g.update(1/hz,cover)
   const visible=g.units.filter(u=>!u.friend&&u.hp&&!u.inside&&u.age>=u.entryTime)
   if(visible.length!==9)continue
   const high=visible.find(u=>u.gallery),low=visible.find(u=>u.point)
   assert.ok(high.y>2&&low.z>=-4.11)
   assert.ok(visible.every(u=>{
     const {x,y}=g.head(u)
     return x>0&&x<1&&y>0&&y<1
   }))
   together++
 }
 assert.ok(together>3*hz,'Ventana de nueve unidades '+i+'/'+wave)
}
// Un tirador móvil recupera la protección si cae el guardia central.
{
 const g=new Mission(checkpoint(27,1),{armory:3,slot:3})
 const u=g.units.find(b=>b.shield)
 for(let n=0;n<239;n++){
   const aim=g.head(u)
   if(g.t>=3.55&&g.trace(aim)?.u===u)break
   g.update(1/60,{aim:cover.aim,swap:-1})
 }
 assert.equal(g.trace(g.head(u))?.u,u)
 const old=u.shield
 g.update(1/60,{aim:g.head(u),fire:true,swap:-1})
 const event=g.events.find(e=>e.name==='relocate')
 assert.ok(!u.hp&&event?.u!==u&&old.recovered&&old.hp>0)
 const mate=event.u
 for(let n=0;n<91;n++)g.update(1/60,cover)
 assert.ok(!mate.crossing&&mate.shield===old&&Math.abs(mate.x-old.x)<.75&&mate.z<old.z)
}
