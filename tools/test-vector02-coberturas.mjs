import assert from 'node:assert/strict'
import {Group,Raycaster,Vector3} from 'three'
import {Mission} from '../src/vector02/mission.js'
import {checkpoint} from '../src/vector02/case.js'
import {barrierHit} from '../src/vector02/cover.js'
import {shelter} from '../src/vector02/shelter.js'
import {barricade} from '../src/vector02/barricade.js'
import {clearPulse} from '../src/vector02/patrol.js'

const aim={x:.52,y:.4},frame={aim,covered:true,swap:-1}
const ray=new Raycaster(),direction=new Vector3(0,0,-1),parent=new Group()
const siteKeys=new Set(),types=new Set(),counts=new Set(),materials=new Set()
let shots=0,cases=0,rays=0,waves=0
for(let slot=0;slot<33;slot++){
 const file=checkpoint(slot>=30?slot-12:slot,slot>=30?2:1)
 const start=new Mission(file),plan=start.shelter
 assert.equal(plan.slot,slot)
 siteKeys.add([plan.surface,plan.lean,plan.drop,plan.depth].join('/'))
 for(let q=0;q<=2;q++){
  const model=shelter(slot,q)
  model.root.updateMatrixWorld(true)
  assert.ok(model.root.children.length<=3)
  for(const x of [-.49,0,.49])for(const y of [-.12,-.23]){
   ray.set(new Vector3(x,y,.5),direction)
   const p=ray.intersectObject(model.root,true)[0]
   assert.ok(p&&Math.abs(p.point.z)<.037,'Cara de apoyo '+slot)
   rays++
  }
  model.dispose()
 }
 const groups=start.sector.waves
 if(!groups.length){
  assert.ok([15,17].includes(slot)&&!start.boxes.length)
  continue
 }
 for(let wave=0;wave<groups.length;wave++){
  waves++
  for(const level of [0,1,2]){
   const g=new Mission(file,{level})
   if(wave){g.units.length=g.boxes.length=0;g.wave=wave-1;g.spawn()}
   const u=g.units.find(u=>u.shield),b=u.shield
   const note=[slot,wave,level,u.kind].join('/')
   assert.equal(g.boxes.filter(v=>!v.spare).length,1)
   assert.equal(g.boxes.length,u.reserve?2:1)
   if(u.reserve)assert.ok(g.boxes.includes(u.reserve)&&u.reserve!==u.shield)
   assert.equal(b.slot,slot)
   counts.add(b.panels.length);materials.add(b.surface);types.add(b.type)
   if(level===1){
    for(const item of g.boxes){
    const b={...item,base:0}
    const wall=barricade(parent,b)
    parent.updateMatrixWorld(true)
    for(const part of b.panels){
     // Ejes perpendiculares y pulsos en sentidos opuestos.
     for(const offset of [-.27,0,.27]){
      const x=b.x+part.x+part.w*offset
      for(const dy of [-.014,.014]){
       const y=part.h+dy
       ray.set(new Vector3(x,y,0),direction)
       assert.equal(!!ray.intersectObject(wall.body,true).length,dy<0,'Malla '+note)
       assert.equal(Number.isFinite(barrierHit(b,x,y,0,0,0,-1)),dy<0,'Tiro '+note)
       rays++
      }
     }
     const x=b.x+part.x
     const pulse=y=>clearPulse({units:[],boxes:[b]},x,y,b.z-1,x,y,b.z+1)
     assert.equal(pulse(part.h-.08),false)
     assert.equal(pulse(part.h+.08),true)
    }
    wall.dispose()
    }
   }
   let hidden=false,visible=false
   const hp=g.hp
   g.ammo[0]=0
   for(let j=0;j<540;j++){
    g.update(1/60,frame)
    for(const e of g.events.splice(0)){
     if(e.name==='cover'||e.name==='block')assert.equal(e.surface,plan.surface)
     if(e.name==='block')shots++
    }
    if(!b.hp||u.age<.7)continue
    const occluded=y=>barrierHit(b,0,1.58,0,u.x,y-1.58,u.z)<1
    hidden||=occluded(u.kind==='guard'?.69:u.kind==='hound'?.38:u.y)
    visible||=u.warn>.4&&!occluded(u.y+u.weak-.4*u.duck)
   }
   assert.ok(hidden&&visible,'Resguardo y ventana de réplica '+note)
   assert.ok(g.ammo[0]===g.gun.cap&&g.hp===hp,note)
   for(let j=0;j<16;j++)g.update(1/60,{...frame,covered:false})
   // Al salir sigue en la estación a la que corrió durante la rotura.
   for(let j=0;j<72&&g.cover>.001;j++)g.update(1/60,{...frame,covered:false})
   assert.ok(Math.abs(g.camera.x-g.plate.to)<.001&&Math.abs(g.plate.to)<=1.43)
   assert.ok(g.events.some(e=>e.name==='uncover'&&e.surface===plan.surface))
   cases++
  }
 }
}
assert.equal(siteKeys.size,33)
assert.deepEqual([...counts].sort(),[1,2,3,4])
assert.equal(types.size,4);assert.equal(materials.size,6)

// Un disparo a través de la placa la desgasta antes de alcanzar a Vector.
// La abertura y el bastidor roto dejan de bloquear ambos sentidos.
const mission=new Mission(checkpoint(6))
const b=mission.boxes[0],p=b.panels[1]
const x=b.x+p.x
const missile=y=>({age:0,duration:.3,x,y,z:b.z-.54,endX:x})
const hp=b.hp
assert.equal(mission.obstructed(missile(.23),.1),true)
assert.equal(b.hp,hp-1)
assert.equal(mission.obstructed(missile(1.38),.1),false)
mission.breakBox(b)
assert.equal(mission.obstructed(missile(.23),.1),false)
console.log('Coberturas OK',{puestos:siteKeys.size,waves,cases,rays,shots})
