import assert from 'node:assert/strict'
import * as T from 'three'
import {course,initial,simulate,dt} from '../src/filo/mountain.js'
import {rider} from '../src/filo/rider.js'

const c=course(0),a=rider(new T.Scene(),new T.Texture(),new T.Texture(),new T.Texture())
const boots=a.deck.parent.children.filter(o=>o!==a.deck)
const board=a.deck.children[0].geometry.attributes.position
function sample(s,side){
 a.pose(Object.freeze({...s}),side)
 a.root.updateMatrixWorld(true)
 a.root.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)))
 for(const o of boots){
  const toe=new T.Vector3(0,0,1).applyQuaternion(o.quaternion)
  assert.ok(toe.x*side>.9&&toe.z*o.position.z>0)
 }
 return {hip:a.body.position.toArray(),yaw:a.body.rotation.y,arm:a.arms[0].hand.position.toArray(),
  tip:board.getY(0),binding:board.getY(108),center:board.getY(80)}
}

for(const side of [-1,1]){
 const s={...initial(),v:17,d:18,t:1.1,lean:.6,edge:.57}
 const early=sample(s,side),settled=sample({...s,vx:6},side)
 assert.ok(early.hip[0]>settled.hip[0]+.02&&early.yaw<settled.yaw-.05)
 assert.notDeepEqual(early.arm,settled.arm)
 assert.equal(sample({...s,lean:-.6},side).center,early.center)
 assert.deepEqual(sample(s,side),early)
 for(const spin of [0,1]){
  const run={...initial(),v:17},events=[],after=[]
  for(let i=0;i<280;i++){
   const u={brake:0,turn:0,skid:0,assist:true,grab:false,jump:i===33,tuck:i<33?1:0,spin:i>=33&&i<84?spin:0}
   simulate(c,run,u,dt,(_,e)=>events.push(e))
   const pose=sample(run,side)
   if(run.land)after.push(pose)
  }
  assert.deepEqual(events,['jump','land'])
  assert.equal(run.score,spin?260:80)
  const contact=after[0],low=after[12],end=after.at(-1)
  assert.ok(low.hip[1]<contact.hip[1]-.08&&end.hip[1]>contact.hip[1])
  assert.ok(low.center<contact.center-.006)
  assert.ok(after.some(f=>f.tip>contact.tip+.003)&&after.some(f=>f.tip<contact.tip-.001))
  assert.ok(after.every(f=>Math.abs(f.binding-contact.binding)<.0001))
  console.log({side,spin,points:run.score,compressionMm:Math.round(1000*(contact.hip[1]-low.hip[1]))})
 }
}
