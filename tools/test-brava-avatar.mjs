// Verify the exported model, lid controls, reach and replay on four trajectories.
import assert from 'node:assert/strict'
import * as T from 'three'
import {rider} from '../src/brava/rider.js'
import {run} from './brava-cases.mjs'

const scene=new T.Group(),pose=rider(scene)
const find=id=>scene.getObjectByName(id)
const head=find('head'),face=find('portrait'),hair=find('wet-hair')
const {position}=face.geometry.attributes
const lids=face.geometry.morphAttributes.position[0]
assert.equal(position.count,8944)
assert.equal(face.geometry.index.count/3,17860)
face.geometry.computeBoundingBox()
const size=face.geometry.boundingBox.getSize(new T.Vector3())
assert.ok(size.y>.23&&size.y<.25&&size.x>.16&&size.x<.20)
const moving=[0,0]
for(let i=0;i<position.count;i++){
 if(!lids.getY(i))continue
 // Blink weights must not leak onto cheeks, forehead or the nose.
 const x=position.getX(i)
 assert.ok(Math.abs(x)>.016&&Math.abs(x)<.049&&Math.abs(position.getY(i))<.014&&position.getZ(i)<-.057)
 moving[+(x>0)]++
}
assert.equal(moving[0],moving[1])
assert.ok(moving[0]>240)
const {shoulders}=find('athlete').userData
const hands=[find('lead'),find('touch')],wrist=new T.Vector3()
const data={frames:0,airGrabs:0,touches:0,peakDistance:0,grabDistance:0,closed:0}
const snapshot=()=>[...head.position,...head.quaternion,...face.morphTargetInfluences,
 ...hair.morphTargetInfluences,...shoulders[1],...hands[1].position,...hands[1].quaternion]
for(const mode of ['grab','normal','dificil','reserva']){
 const frames=run(mode)
 let expected
 for(const s of frames){
   pose(s,false,0)
   if(s.tick===921)expected=snapshot()
   data.frames++
   if(face.morphTargetInfluences[0]>.92)data.closed++
   if(s.touch)data.touches++
   for(const [i,palm] of hands.entries()){
     wrist.set(0,0,.048).applyQuaternion(palm.quaternion).add(palm.position)
     const dist=wrist.distanceTo(shoulders[i])
     data.peakDistance=Math.max(dist,data.peakDistance)
     assert.ok(dist<.605,mode+' @ '+s.tick+' wrist '+i+' = '+dist)
     if(i===1&&s.grip>.999){
       data.airGrabs++
       data.grabDistance=Math.max(dist,data.grabDistance)
       assert.ok(dist<.564&&dist>.47)
     }
   }
 }
 pose(frames[540],true,0)
 pose(frames[921],false,0)
 assert.deepEqual(snapshot(),expected)
}
console.log(data)
assert.ok(data.closed>50&&data.airGrabs>=90&&data.touches>650)
