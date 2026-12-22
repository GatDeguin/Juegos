import assert from 'node:assert/strict'
import * as T from 'three'
import {observeStance} from './brava-posture.mjs'
import {run} from './brava-cases.mjs'
import {leashLength} from '../src/brava/leash.js'
import {shape,floor,wallAt} from '../src/brava/surf.mjs'
import {reef,crest,facePoint,swell} from '../src/brava/break.mjs'
import {rider} from '../src/brava/rider.js'
import {deckTop} from '../src/brava/stance.js'

const scene=new T.Group(),pose=rider(scene)
const suit=scene.getObjectByName('neoprene').geometry
const cloth=suit.attributes.position.array
const edges=new Map()
for(let i=0;i<suit.index.count;i+=3){
 for(let j=0;j<3;j++){
   const a=suit.index.getX(i+j),b=suit.index.getX(i+(j+1)%3)
   const key=Math.min(a,b)*suit.attributes.position.count+Math.max(a,b)
   const e=edges.get(key)||[0,0]
   e[0]++;e[1]+=Math.sign(a-b);edges.set(key,e)
 }
}
let border=0
for(const [uses,dir] of edges.values()){
 if(uses===1)border++
 else assert.ok(uses===2&&dir===0,'Costura doblada o triángulo invertido')
}
assert.equal(border,48+32+32,'Solo deben quedar abiertos cuello y tobillos')

const route=run('grab')
pose(route[0],false,0)
const point=new T.Vector3()
const soles=[]
for(const id of ['front-foot','rear-foot']){
 const foot=scene.getObjectByName(id)
 foot.updateMatrix()
 const p=foot.getObjectByName('sole').geometry.attributes.position
 let gap=Infinity,heel=0,ball=0
 for(let i=0;i<p.count;i++){
   point.fromBufferAttribute(p,i).applyMatrix4(foot.matrix)
   const d=point.y-deckTop(point.x,point.z)
   gap=Math.min(gap,d)
   if(d<.001){
     if(p.getZ(i)>.038)heel++
     if(p.getZ(i)<-.079)ball++
   }
 }
 assert.ok(gap>-.00001&&heel>0&&ball>0,'Pie sin apoyo en '+id)
 soles.push({id,gap,heel,ball})
}
// Raycast the actual packed traction mesh instead of reusing the formula
// that generated the underside of the foot. Check both weight-bearing zones.
const eva=scene.getObjectByName('EVA')
const back=scene.getObjectByName('rear-foot')
const skin=back.getObjectByName('sole').geometry.attributes.position
const beam=new T.Raycaster(),down=new T.Vector3(0,-1,0)
const bearing={heel:0,ball:0,hits:0,min:Infinity}
const surface=new T.Mesh(eva.geometry,eva.material)
for(let i=0;i<skin.count;i++){
 point.fromBufferAttribute(skin,i).applyMatrix4(back.matrix)
 const y=point.y
 point.y=.2
 beam.set(point,down)
 const hit=beam.intersectObject(surface,false)[0]
 if(!hit)continue
 bearing.hits++
 const gap=y-hit.point.y
 bearing.min=Math.min(bearing.min,gap)
 if(gap<.001&&skin.getZ(i)>.038)bearing.heel++
 if(gap<.001&&skin.getZ(i)<-.079)bearing.ball++
}
assert.ok(bearing.min>-.0001&&bearing.heel&&bearing.ball,'La planta no apoya en la geometría exportada')
const path=scene.getObjectByName('leash').userData.path
const deck=scene.getObjectByName('deck'),plug=new T.Vector3(.07,.087,.94)
const anchor=new T.Vector3(),inverse=new T.Matrix4()
const stats={lengthError:0,plugError:0,minHeight:Infinity,impacts:0,gap:0,open:0}
const sleeves=['left','right'].map(side=>{
 const array=scene.getObjectByName(side).getObjectByName('sleeve').geometry.attributes.position.array
 return {array,prev:array.slice()}
})
let maxSpeed=0,maxFrame=0,armStep=0,armTick=0,twist=0
const prev=cloth.slice()
const tubes=[]
const stance=scene.getObjectByName('athlete').userData.stance
const knees=observeStance()
const freePalm=scene.getObjectByName('touch')
const clearance={sleeve:Infinity,finger:Infinity,ticks:0}
for(const s of route){
 pose(s,false,0)
 knees.sample(s.tick,stance)
 // At the top of a turn the rider must clear the face without a reach.
 // Use the local section at each sample, including the trailing elbow.
 if(!s.air&&s.reach<.01&&!s.grip&&s.x>.55){
   clearance.ticks++
   const {array}=sleeves[1]
   for(let i=0;i<array.length;i+=9){
     const wall=wallAt(shape(s.t,array[i+2]),array[i+1])
     clearance.sleeve=Math.min(clearance.sleeve,wall-array[i])
   }
   point.set(0,0,-.145).applyQuaternion(freePalm.quaternion).add(freePalm.position)
   clearance.finger=Math.min(clearance.finger,wallAt(shape(s.t,point.z),point.y)-point.x)
 }
 inverse.copy(deck.matrixWorld).invert()
 const length=path.reduce((sum,p,i)=>i?sum+p.distanceTo(path[i-1]):0,0)
 stats.lengthError=Math.max(stats.lengthError,Math.abs(length-leashLength))
 stats.plugError=Math.max(stats.plugError,anchor.copy(path.at(-1)).applyMatrix4(inverse).distanceTo(plug))
 stats.minHeight=Math.min(stats.minHeight,anchor.copy(path[0]).applyMatrix4(inverse).y)
 for(let j=0;j<cloth.length;j+=3){
   const x=cloth[j]-prev[j],y=cloth[j+1]-prev[j+1],z=cloth[j+2]-prev[j+2]
   const travel=x*x+y*y+z*z
   assert.ok(Number.isFinite(travel))
   if(travel>maxSpeed){maxSpeed=travel;maxFrame=s.tick}
 }
 prev.set(cloth)
 for(const {array,prev} of sleeves){
   for(let j=0;j<array.length;j+=3){
     const x=array[j]-prev[j],y=array[j+1]-prev[j+1],z=array[j+2]-prev[j+2]
     const move=x*x+y*y+z*z
     assert.ok(Number.isFinite(move))
     if(move>armStep){armStep=move;armTick=s.tick}
   }
   // Subtract the opposite point of the same ring. Translation of the
   // whole shoulder cannot hide or inflate a seam flipping across the arm.
   const radius=(a,j)=>a[72*3+j]-a[84*3+j]
   const displacement=[0,1,2].map(j=>radius(array,j)-radius(prev,j))
   twist=Math.max(twist,Math.hypot(...displacement)*.5)
   prev.set(array)
 }
 for(const z of [1,0,-.505,-1,-1.5,-2.6,-4.4,-8,-14,-27]){
   const w=reef(s.t,z,s.d-z,shape(s.t,z)),lip=crest(w,s.d-z,s.t)
   if(s.tick%60===0)for(let i=1;i<=80;i++){
     assert.deepEqual(facePoint(w,lip,i/40,i),facePoint(w,lip,i/40),'La superficie acelerada difiere del perfil físico')
   }
   if(z===-27)stats.open=Math.max(stats.open,lip.y)
   if(lip.strike.u<2){
     const [x,y]=facePoint(w,lip,lip.strike.u)
     const gap=Math.abs(y-floor(x)-swell(x,s.d-z,s.t))
     assert.ok(Math.abs(lip.strike.x-x)<1e-7)
     stats.gap=Math.max(stats.gap,gap)
     stats.impacts++
   }
   const end=facePoint(w,lip,2)
   assert.ok(Math.hypot(end[0]-lip.x,end[1]-lip.y)<1e-6,'Rocío separado del borde')
   if(z===0&&[540,1320,2100].includes(s.tick)){
     const arch=facePoint(w,lip,1.52)
     tubes.push({tick:s.tick,height:arch[1],span:w.radius+1.1-lip.x})
   }
 }
}
console.log(knees.stats)
for(const row of knees.stats){
 assert.equal(row.samples,2701)
 assert.equal(row.belowAnkle,0,'Rodilla por debajo del tobillo')
 assert.ok(row.minHeight>.266&&row.peakTilt<68,'Se hundió la rodilla '+row.leg+' en '+row.minTick)
 assert.ok(row.boneError<.001&&row.peakLateral<27&&row.peakStep<4,'Giro o estiramiento de pierna fuera de rango')
}
assert.ok(clearance.ticks>200&&clearance.sleeve>0&&clearance.finger>0,'El brazo en reposo atraviesa la pared')
console.log({clearance,bearing,stats,soles,border,maxStep:Math.sqrt(maxSpeed),maxFrame,armStep:Math.sqrt(armStep),armTick,twist,tubes})
assert.ok(stats.lengthError<.001&&stats.plugError<1e-5,'El cabo se estira o se despega')
assert.ok(stats.minHeight>.138,'La unión del cabo atraviesa el pie')
assert.ok(stats.gap<.0006&&stats.impacts>900,'La espuma no coincide con el impacto de la cresta')
assert.ok(stats.open<.15,'La ola no se disuelve en mar abierto')
assert.ok(twist<.061,'Se invirtió la costura del hombro')
assert.ok(Math.sqrt(armStep)<.155,'Salto de vértices de la manga')
assert.ok(Math.sqrt(maxSpeed)<.19,'Salto de vértices del traje')
for(let i=0;i<3;i++){
 const a=tubes[i],b=tubes[(i+1)%3]
 assert.ok(Math.hypot(a.span-b.span,a.height-b.height)>.12,'Tubos demasiado parecidos')
 assert.ok(a.height>1.69&&a.span>3.45,'Tubo sin espacio')
}
