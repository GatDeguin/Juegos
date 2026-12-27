import assert from 'node:assert/strict'
import * as T from 'three'
import {initial,simulate,course,dt} from '../src/filo/mountain.js'
import {rider} from '../src/filo/rider.js'
import {chestRig} from '../src/filo/chest.js'

const u={tuck:0,turn:0,brake:0,skid:0,assist:true,grab:false,spin:0}
const park=course(2),flat={...park,features:[],y:()=>0,base:()=>0}
function run(d,hold,steps,c=flat){
 const s={...initial(),d,v:13},events=[]
 for(let i=0;i<280;i++){
  simulate(c,s,{...u,jump:i===0,grab:i<hold,spin:i<Math.abs(steps)?Math.sign(steps):0},dt,(label,key)=>events.push({label,key,d:s.d,score:s.score}))
  if(events.at(-1)?.key==='fall')break
  if(s.airTime)assert.equal(s.score,0)
  if(s.rail)assert.equal(s.air+s.airTime+Math.abs(s.rise)+Math.abs(s.spin)+s.last,0)
 }
 return {s,events}
}
for(const sign of [-1,1]){
 for(const [hold,steps,points] of [[1,0,80],[12,0,80],[20,0,80],[64,0,450],[0,51,260],[68,49,630],[60,25,0]]){
  const {s,events}=run(0,hold,steps*sign)
  assert.equal(s.score,points)
  assert.equal(s.switched,steps>40)
  assert.equal(events.at(-1).key,points?'land':'fall')
  if(points){assert.ok(Math.abs(s.align)<.001);assert.ok(Math.abs(s.lookSide-(s.switched?-1:1))<.001)}
 }
 const {s,events}=run(51,60,51*sign,park)
 assert.equal(s.score,880);assert.ok(s.switched)
 assert.deepEqual(events.map(e=>e.key),['jump','land','rail','gate'])
 assert.equal(events[1].score,630)
 assert.ok(events[1].d>56&&events[1].d<69)
 assert.equal(events[3].score,880)
 const skim=run(55,60,51*sign,park)
 assert.equal(skim.s.score,630)
 assert.equal(skim.s.rail,0)
}
const a=rider(new T.Scene(),new T.Texture(),new T.Texture()),rig=chestRig(a)
let error=0,count=0
for(const aspect of [16/9,9/16]){
 const camera=new T.PerspectiveCamera(83,aspect,.05,100)
 camera.position.set(.04,1.32,.18);camera.rotation.x=-.7
 for(const side of [-1,1])for(const pov of [true,false])for(const lean of [-.7,0,.7]){
  const s={...initial(),v:20,air:1.3,airTime:.4,grip:1,lean}
  a.pose(s,side);rig.toggle(pov)
  if(pov)rig.fit(camera,s,side,.06,false,side)
  const hand=a.arms.find(v=>v.k===side).hand
  const end=new T.Vector3(0,.14,0).applyQuaternion(hand.quaternion).add(hand.position)
  const edge=new T.Vector3(side*.13,.036,0).applyMatrix4(a.deck.parent.matrix)
  error=Math.max(error,end.distanceTo(edge));count++
 }
}
assert.ok(error<.012,error)
console.log('FILO · 18 saltos y recepciones, 2 sentidos, '+count+' posturas. Error máximo del punto de agarre '+Math.round(error*1000)+' mm')
