import assert from 'node:assert/strict'
import {Mission} from '../src/vector02/mission.js'
import {checkpoint} from '../src/vector02/case.js'
import {opening} from '../src/vector02/portal.js'
import {dutyFacing} from '../src/vector02/duty.js'

const tick={aim:{x:.52,y:.41},swap:-1,covered:true}
let waves=0,reached=0,patrols=0,arrivals=0
// Avanzar por la transición real. Sólo anticipar la baja de los grupos
// anteriores, una vez que ya salieron del pasillo y se cerró su puerta.
function advance(g,wave,hz,input=tick){
 for(let j=0;g.wave<wave&&j<18*hz;j++){
   if(g.phase==='fight'&&!g.access.open&&g.units.every(u=>!u.inside)){
     for(const u of g.units)if(!u.friend)u.hp=0
   }
   g.update(1/hz,input)
 }
 assert.equal(g.wave,wave,'No llegó el relevo de '+g.sector.index)
 g.events.length=0
}

for(let slot=0;slot<33;slot++){
 const file=checkpoint(slot>29?slot-12:slot,slot>29?2:1)
 const count=new Mission(file).sector.waves.length
 for(let wave=0;wave<count;wave++){
  const g=new Mission(file)
  advance(g,wave,60)
  waves++
  const tag='sector '+slot+' relevo '+wave
  const bots=g.units.filter(u=>!u.friend&&u.hp)
  const d=g.access,crossed=new Set(),jobs=new Set(),reserves=new Set()
  // En el núcleo también se eleva la placa posterior del rotor.
  const back=g.sector.m===9?-1.4:.1
  assert.equal(bots.length,g.sector.waves[wave].length,tag)
  assert.equal(d.arrivals.length,wave?bots.length:0,tag)
  assert.equal(d.open,0,tag)
  for(const u of bots){
   if(!wave){
    assert.ok(u.patrolling&&!u.inside&&!u.bay&&u.age>=0&&u.z>d.z+.6,tag)
    patrols++
   }else{
    assert.ok(d.arrivals.includes(u)&&u.bay===d&&u.inside&&u.z+u.r<d.z+back,tag)
    arrivals++
   }
  }
  for(let step=0;step<780;step++){
   g.update(1/60,tick)
   for(const e of g.events)if(e.name==='throw'){
    const source=bots.find(u=>u.id===e.p.source)
    assert.ok(source&&!source.inside&&source.z>=d.z+.6&&g.phase==='fight',tag+' tiro oculto')
   }
   g.events.length=0
   for(const u of bots){
    if(u.reserve&&u.shield===u.reserve&&u.reserve.hp)reserves.add(u)
    if(g.phase==='travel'){
     assert.ok(u.duty?.job&&!u.inside&&!u.attacks&&!u.warn,tag+' sin servicio previo')
     const body={rotation:{y:0}}
     const pose=dutyFacing(g,u,body)
     if(pose&&Math.hypot(body.rotation.y,pose.look,pose.head,pose.arm,u.run)>.05)jobs.add(u)
    }
    if(!wave)continue
    const z=u.z-d.z
    if(z<.6)assert.ok(u.inside,tag+' visible antes de salir')
    if(u.inside)assert.ok(!u.warn&&!u.attacks&&!u.throwing&&!u.flash&&!u.salvo&&g.squad?.u!==u,tag)
    if(z<=.6+u.r){
     const top=u.y+u.height*(u.kind==='drone'?.5:1)
     assert.ok(Math.abs(u.x-d.x)+u.r<=d.w*.5,tag+' contra la jamba')
     assert.ok(u.y>=0&&top<(g.sector.m===9?4.1:3.28),tag+' fuera del hueco')
     if(z+u.r>=back)assert.ok(opening(g.sector.index,g,0)>.999&&!d.live,tag+' puerta cerrada')
     if(z>=0&&z<.6)crossed.add(u)
    }
   }
  }
  const sealAtExit=wave===g.sector.waves.length-1&&[11,16].includes(g.sector.index)
  assert.equal(d.open,sealAtExit?1:0,tag+' cierre incompleto')
  for(const u of bots){
    assert.ok(!u.inside&&(wave?crossed:jobs).has(u),tag+' sin cruce o sin actividad')
    if(u.reserve){assert.ok(reserves.has(u),tag+' sin relevo');reached++}
    if(u.gallery){
      assert.ok(u.platform===g.platform&&u.platform.unit===u&&u.platform.open===1,tag)
      assert.ok(Math.abs(u.y-u.platform.deck)<.001&&Math.abs(u.x-u.platform.x)<.25,tag)
    }
  }
 }
}
assert.equal(waves,63)
assert.ok(reached>=12,'Se perdieron coberturas de reserva')
// El primer cierre retiene un dron. En Señal de salida hay dos máquinas
// y la segunda tampoco puede adelantar a la primera durante el bloqueo.
for(const hz of [30,60,120])for(const index of [1,2])for(const late of [true,false]){
 const g=new Mission(checkpoint(index,1))
 const frame={...tick,covered:false}
 advance(g,1,hz,frame)
 const d=g.access,queue=d.arrivals.slice()
 assert.equal(queue.length,index===1?1:2)
 for(let j=1;j<Math.ceil((late?1.6:.15)*hz);j++)g.update(1/hz,frame)
 frame.aim=g.project(d.x,3.372,d.z+.62)
 assert.equal(g.trace(frame.aim)?.gate===d,!late)
 g.update(1/hz,{...frame,fire:true})
 assert.equal(d.tripped,!late)
 assert.equal(d.held,late?0:g.t+1.13)
 const pose=()=>queue.map(u=>[u.age,u.x,u.y,u.z])
 const before=pose(),clock=d.clock,open=d.open
 for(let n=1;n<Math.ceil(1.13*hz);n++){
   g.update(1/hz,frame)
   if(!late){
     assert.equal(d.clock,clock)
     assert.equal(d.open,open)
     assert.deepEqual(pose(),before)
     assert.ok(!d.live&&queue.every(u=>u.inside&&!u.warn&&!u.attacks))
   }else assert.ok(queue.every((u,j)=>u.age>before[j][0]))
 }
 g.update(1/hz,frame)
 assert.ok(d.clock>clock&&queue.every((u,j)=>u.age>before[j][0]))
 for(let n=0;n<4*hz;n++)g.update(1/hz,frame)
 assert.ok(queue.every(u=>!u.inside&&u.z>d.z+1.96&&u.age>=u.entryTime))
 assert.ok(!d.open&&!d.live)
}
console.log('Patrulla, cruces, cobertura y bloqueo OK',{waves,patrols,arrivals,reached})
