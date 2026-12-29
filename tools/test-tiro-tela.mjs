import assert from 'node:assert/strict'
import {Vector2,Vector3} from 'three'
import {athlete,athleteBind} from '../src/tiro-personas.js'
import {recordLook,replayLook,shirtMotion} from '../src/tiro-tela.js'

const V=(...args)=>new Vector3(...args)
for(const glove of [false,true]){
 const {upper,body,head}=athlete(athleteBind(),{g:1,variant:glove?1:0,glove})
 const panels=upper.morphAttributes.position.slice(-4)
 const sizes=[body,upper,head].map(g=>g.morphAttributes.position.length)
 assert.equal(sizes[1],glove?8:7)
 assert.equal(sizes[2],5)
 const base=upper.attributes.position
 for(const [i,attr] of panels.entries()){
  assert.equal(attr.name,'panel'+i)
  let max=0
  for(let j=0;j<attr.count;j++){
   const offset=Math.hypot(attr.getX(j),attr.getY(j),attr.getZ(j))
   if(base.getY(j)<=.967||base.getY(j)>=1.409)assert.equal(offset,0)
   max=Math.max(max,offset)
  }
  assert.ok(max>.009&&max<.019)
 }
 const piece=n=>({morphTargetInfluences:Array.from({length:n},(_,i)=>.03*i)})
 const rig={J:athleteBind(),V:{ls:V(),rs:V()},mesh:piece(sizes[0]),upper:piece(sizes[1]),portrait:piece(sizes[2]),
  eyes:{map:{offset:new Vector2(.08,-.04)}},fingerCurl:.76,curlBias:-.08,gaze:V(.4,.2,2),
  draw(look,curl,bias){this.gaze.copy(look);this.fingerCurl=curl;this.curlBias=bias}}
 const out=rig.upper.morphTargetInfluences
 function sample(hz,rain){
  const advance=shirtMotion(),wind=V(4,0,0)
  rig.gazeDt=1/hz
  advance(rig,wind,rain,0)
  for(let f=1;f<=hz*2;f++){
   const t=f/hz
   rig.V.ls.z=rig.V.rs.z=t<1?-4*Math.sin(t*Math.PI):0
   advance(rig,wind,rain,t)
   assert.ok(out.slice(-4).every(v=>v>=-.181&&v<=1.381))
  }
  return out.slice(-4)
 }
 const dry=sample(120,0),wet=sample(120,1)
 assert.ok(dry[0]>dry[3]&&dry[0]>wet[0])
 for(const hz of [30,60])sample(hz,0).forEach((v,i)=>assert.ok(Math.abs(v-dry[i])<.01))
 const a=recordLook(rig)
 rig.fingerCurl=.17;rig.curlBias=.04;rig.gaze.set(3,1,2)
 rig.eyes.map.offset.set(-.05,.01)
 for(const part of [rig.upper,rig.portrait,rig.mesh])part.morphTargetInfluences.fill(.81)
 const b=recordLook(rig)
 for(const u of [.5,1,0,1,0]){
  replayLook(rig,a,b,u,V())
  const pose=recordLook(rig)
  for(const name of ['face','shirt','legs']){
   for(const [i,v] of pose[name].entries())assert.ok(Math.abs(v-(a[name][i]*(1-u)+b[name][i]*u))<1e-8)
  }
  for(const name of ['x','y','curl','bias'])assert.ok(Math.abs(pose[name]-(a[name]*(1-u)+b[name]*u))<1e-8)
  assert.ok(pose.look.distanceTo(V().lerpVectors(a.look,b.look,u))<1e-7)
 }
}
console.log('Paneles, anclajes, carga de agua, 30/60/120 Hz y repetición de arquero y ejecutante OK')
