import assert from 'node:assert/strict'
import {Mission} from '../src/vector02/mission.js'
import {checkpoint} from '../src/vector02/case.js'

// En estos cuatro sectores el primer ataque del guardia es con su arma.
// Una sola patrulla permite seguir cada bala sin simular disparos ni daños.
const sectors=[4,5,10,3],pressure=[4,5,6,3]
function setup(slot,hz,reduced,mode){
 const g=new Mission(checkpoint(sectors[slot],1),{reduced},'practice',{waves:['g'],people:0,job:''})
 const tag=[slot,hz,reduced?'reducido':'normal',mode].join(' · ')
 const guard=g.units[0]
 assert.equal(guard.loadout,slot,tag)
 function tick(covered){
   g.events.length=0
   g.update(1/hz,{aim:{x:.02,y:.03},swap:-1,covered})
   assert.ok(g.t<40&&g.phase!=='failed',tag+' tiempo')
   return g.events
 }
 return {g,tag,guard,tick}
}

function cycle(slot,hz,reduced,mode){
 const {g,tag,guard,tick}=setup(slot,hz,reduced,mode)
 const scenery=mode==='escenario'
 // En la prueba con escenario las barreras del rival también reciben balas.
 if(!scenery)for(const b of g.boxes)g.breakBox(b)
 const hp=g.hp,score=g.file.score
 const pending=new Set()
 let threats=0,extra=0,warnings=0,blocks=0,paid=0,damage=0,intercepted=0,passed=0
 let covered=mode!=='expuesto'
 do{
   const events=tick(covered)
   for(const e of events){
     if(e.name==='danger')warnings++
     if(e.name!=='throw')continue
     const p=e.p
     assert.ok(p.kind==='guard'&&p.source===guard.id&&p.loadout===slot&&!p.thrown&&!p.stray,tag)
     if(p.pressure){
       assert.ok(!p.dangerous&&p.followup,tag+' presión')
       extra++
     }else{
       assert.ok(p.dangerous&&!p.followup&&warnings===1,tag+' aviso')
       threats++
     }
     pending.add(p)
   }
   const ended=[...pending].filter(p=>!g.projectiles.includes(p))
   const walls=events.filter(e=>e.name==='hit'||e.name==='break'||e.name==='shatter')
   const blocked=events.filter(e=>e.name==='block')
   // Cada impacto tiene un solo destino. Un obstáculo puede destruirse
   // en el mismo cuadro en que otro disparo alcanza la placa.
   assert.ok(walls.length<=ended.length&&(!walls.length||scenery),tag+' obstáculo')
   intercepted+=walls.length
   if(g.cover>.54){
     assert.equal(blocked.length+walls.length,ended.length,tag+' cubierta')
     if(!walls.length)assert.equal(blocked.filter(e=>e.pressure).length,ended.filter(p=>p.pressure).length,tag)
     blocks+=blocked.length
     paid+=blocked.filter(e=>!e.pressure).length
     if(paid&&mode==='salir')covered=false
   }else{
     assert.equal(blocked.length,0,tag)
     for(const p of ended){
       if(p.pressure){
         const at=g.flight(p)
         assert.ok(at.z>0&&Math.abs(at.x)>.4,tag+' trayectoria libre')
         passed++
       }else damage++
     }
   }
   for(const p of ended)pending.delete(p)
   assert.equal(g.hp,hp-damage,tag+' daño')
   assert.equal(g.file.score,score+30*paid,tag+' puntaje')
   assert.equal(g.plate.left,10-blocks,tag+' placa')
   assert.ok(g.t<10,tag+' ciclo')
 }while(!guard.attacks||guard.salvo||g.projectiles.length)
 assert.deepEqual([guard.attacks,warnings,threats,extra,pending.size],[1,1,1,pressure[slot],0],tag)
 if(mode==='salir')assert.ok(paid===1&&passed>0&&damage===0,tag+' salir tras bloquear')
 if(mode==='expuesto')assert.ok(damage===1&&passed===pressure[slot]&&!paid,tag)
 if(mode==='cubierto')assert.ok(blocks===1+pressure[slot]&&paid===1&&!damage,tag)
 if(scenery)assert.equal(blocks+intercepted,1+pressure[slot],tag)
 return intercepted
}

function replacements(slot,hz,reduced){
 const {g,tag,tick}=setup(slot,hz,reduced,'reposición')
 const hp=g.hp,score=g.file.score
 let hits=0,serial=0,paid=0
 while(serial<2){
   const events=tick(true)
   let replaced=false
   for(const e of events){
     if(e.name==='block'){
       assert.ok(!replaced&&e.surface===g.shelter.surface,tag)
       if(!e.pressure)paid++
       hits++
       assert.equal(e.left,10-hits,tag+' integridad')
       assert.equal(e.shatter,hits===10,tag+' rotura')
     }
     if(e.name==='reinforce'){
       assert.ok(hits===10&&e.covered&&e.surface===g.shelter.surface,tag+' Zero')
       serial++;hits=0;replaced=true
     }
   }
   assert.ok(hits<10,tag+' sin reposición en el mismo cuadro')
   assert.equal(g.plate.serial,serial,tag)
   assert.equal(g.plate.left,10-hits,tag)
   assert.equal(g.plate.age===0,replaced,tag)
   assert.equal(g.hp,hp,tag)
   assert.equal(g.file.score,score+30*Math.min(paid,2),tag+' crédito de patrulla')
 }
}

let cycles=0,obstacles=0,plates=0
for(const hz of [30,60,120])for(const reduced of [false,true])for(const slot of sectors.keys()){
 for(const mode of ['expuesto','cubierto','salir','escenario']){
   obstacles+=cycle(slot,hz,reduced,mode)
   cycles++
 }
 replacements(slot,hz,reduced)
 plates+=2
}
assert.ok(obstacles>0,'La matriz no ejercitó las colisiones del escenario')
console.log('Presión OK',{cycles,obstacles,plates})
