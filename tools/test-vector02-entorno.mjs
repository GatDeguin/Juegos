import assert from 'node:assert/strict'
import {Scene,Vector3,Matrix4} from 'three'
import {Mission} from '../src/vector02/mission.js'
import {checkpoint} from '../src/vector02/case.js'
import {breakables,sightline,stray} from '../src/vector02/breakables.js'

const frame={aim:{x:.52,y:.45},swap:-1}
const transform=new Matrix4(),v=new Vector3()
let objects=0,hits=0,shots=0,bounces=0
for(let slot=0;slot<33;slot++){
 const file=checkpoint(slot>29?slot-12:slot,slot>29?2:1)
 const g=new Mission(file,{armory:2,slot:2}),scene=new Scene(),batch=breakables(scene,g)
 // Ensayar cada primer impacto antes de que una ráfaga enemiga dañe
 // las piezas. A los 160 cuadros ya puede haber cristales rotos.
 while(g.phase==='travel')g.update(1/60,frame)
 assert.ok(g.fixtures.every(f=>f.hp===f.max))
 if(g.sector.waves.length)assert.ok(g.fixtures.length)
 if(g.aux)assert.ok(!sightline(g,g.beacon))
 for(const u of g.units){
   const p=stray(g,u)
   if(!p)continue
   assert.ok(!u.friend&&!u.inside&&sightline(g,null,p,p.target))
   const h=new Mission(file)
   h.boxes=g.boxes
   const dt=1/[30,60,120][shots%3]
   while(p.age<p.duration&&!h.obstructed(p,dt)){}
   assert.ok(h.events.some(e=>e.name==='shatter'&&e.enemy&&e.distance>0))
   shots++
 }
 g.events.length=0;assert.equal(g.weapon,1)
 for(const f of g.fixtures){
   g.aim=g.project(f.x,f.y,f.z)
   assert.ok(g.aim.x>0&&g.aim.x<1&&g.aim.y>0&&g.aim.y<1)
   for(let hp=f.max;hp>0;hp--){
     assert.equal(g.trace(g.aim)?.fixture,f)
     g.shoot()
     assert.equal(f.hp,hp-1)
     assert.ok(g.events.some(e=>e.name==='shatter'&&!e.enemy&&e.destroyed===(hp===1)))
     g.events.length=0
     batch.update(g,1/60);hits++
   }
   assert.equal(sightline(g,g.aim),null)
   objects++
 }
 const hz=[30,60,120][slot%3],prev=new Map()
 for(let j=0;j<2*hz;j++){
   batch.update(g,1/hz)
   for(const m of scene.children){
     assert.ok(m.count<=m.instanceMatrix.count)
     if(!m.name.endsWith('Vidrio')&&!m.name.endsWith('Chapa'))continue
     const pos=m.geometry.attributes.position
     for(let i=0;i<m.count;i++){
       m.getMatrixAt(i,transform)
       let y=Infinity
       for(let k=0;k<pos.count;k++)
         y=Math.min(y,v.fromBufferAttribute(pos,k).applyMatrix4(transform).y)
       assert.ok(y>=0&&Number.isFinite(y),'Pieza bajo el piso')
       const id=m.id*100+i
       if(prev.get(id)<.006&&y>.015)bounces++
       prev.set(id,y)
     }
   }
 }
 batch.dispose()
 assert.equal(scene.children.length,0)
}
assert.ok(objects>0&&hits>objects&&shots>0&&bounces>0)
{
 const g=new Mission(checkpoint(20,1),{armory:3,slot:3,reduced:true}),scene=new Scene(),batch=breakables(scene,g)
 const panel=g.fixtures.find(f=>f.surface==='glass')
 g.camera.z=0;assert.equal(g.weapon,2)
 g.aim=g.project(panel.x,panel.y,panel.z)
 g.shoot();batch.update(g,1/60)
 assert.equal(panel.hp,0)
 assert.equal(scene.getObjectByName('ARGOS / Vidrio').count,0)
 batch.dispose()
}
console.log('Entorno destructible',{objects,hits,shots,bounces})
