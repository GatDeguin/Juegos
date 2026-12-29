// Replay real keyboard impacts on both sides of the count. Only the HP
// and earlier tally are staged, including the referee's separate TKO view.
import assert from 'node:assert/strict'
import {gloveFrame} from '../src/boxing-arm.js'
import {cartel} from '../src/vision/cartel.mjs'
import {locker} from '../src/puerto/vestuario.js'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import * as physics from '../src/vision/ring.mjs'
import {fallPose} from '../src/vision/caida.mjs'
const read=file=>readFileSync(new URL('../src/'+file,import.meta.url))
const source=read('base/pu.js').toString()
const Fight=new Function('JuegosTV',source.slice(source.indexOf('var Ge ='),source.indexOf('var Uh ='))+'return Yr')(physics)
const rig=read('ring-poses.js').toString()
const classic=new Function(rig.slice(rig.indexOf('const clamp='),rig.indexOf('function extend('))+'return classic')()
const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]))

function state(rival,home,key,cima,southpaw,trips){
 const f=new Fight({rival,southpaw,mode:cima?'campaign':'arcade',cima:cima?1:undefined,seconds:120,rounds:3,seed:501,duel:1,esquina:1,
   respuesta:1,arm3d:1,impulse:1,cuerpo:1,contacto:1,distancia:1,amarre:1,cartel:1,cuentaPropia:1,holdRise:true})
 f.resume()
 if(home)f.opts.equipo=(rival%4)+'00'+[0,1,2,7][rival%4]+'000'
 const who=home?'player':'enemy'
 f[who].hp=1
 f[who].roundDrops=f[who].drops=trips-1
 if(!home)f.open=33
 for(let i=0;i<(home?450:50)&&f.state==='fight';i++)f.step(home?0:i===9?key:0)
 assert.equal(f.down,who)
 assert.equal(f[who].roundDrops,trips)
 assert.equal(f.state,trips===3?'end':'count')
 if(trips===3)assert.equal(f.reason,'TKO')
 const view=Object.create(f)
 view[who]={...f[who]};view.state='count';view.start=f.frame
 return view
}
function sim(f,t,rise=0,reduced=false){
 const actor=f[f.down],hero=f.down==='player'
 f.frame=f.start+Math.floor(t);actor.t=Math.floor(t);f.timer=actor.t;f.rise=rise
 const p=hero?classic(f,f.duel.pose,t%1,reduced):f.duel.pose
 return fallPose(f,hero,t%1,reduced,p)
}

// Measure the complete leather, independently of the support points.
const raw=read('props/pu.glb')
const length=raw.readUInt32LE(12),json=JSON.parse(raw.subarray(20,20+length))
const xyz=[]
for(const node of json.nodes)if(node.name==='Cuero'){
 for(const piece of json.meshes[node.mesh].primitives){
  const a=json.accessors[piece.attributes.POSITION],buf=json.bufferViews[a.bufferView]
  const off=28+length+(buf.byteOffset||0)+(a.byteOffset||0)
  for(let i=0;i<a.count;i++)xyz.push([raw.readFloatLE(off+12*i),raw.readFloatLE(off+12*i+4),raw.readFloatLE(off+12*i+8)])
 }
}
const norm=(direction,side)=>{
 const q=gloveFrame(new T.Quaternion(),direction,side,true)
 const n=new T.Vector3(0,1,0).applyQuaternion(q.invert())
 return n.multiply(new T.Vector3(-1.53*side,-1.34,-1.56))
}

function clearance({fist,elbow},hero,i,bulk){
 const d=new T.Vector3(...fist).sub(new T.Vector3(...elbow)).normalize()
 if(hero){d.x=-d.x;d.z=-d.z}
 const n=norm(d,(i?1:-1)*(hero?1:-1))
 let radius=0
 for(const p of xyz)radius=Math.max(radius,p[0]*n.x+p[1]*n.y+p[2]*n.z)
 return fist[1]*1000-66*d.y-radius*(1+.21*bulk)
}

let frames=0,contacts=0,slides=0,minGap=Infinity,maxGap=-Infinity,drift=0
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6)
const Y=new T.Vector3(0,1,0)
function verify(f,hero,id,title,count){
 const actor=f[f.down],end=count===3?103:hero?96:120+30*count
 const stature=hero?1:f.duel.pose.stature,extra=title&&!hero?stature-1:0
 const build=hero?locker.read(f.opts.equipo).build:f.duel.card.build
 const bulk=build-1,reach=1+.8*extra
 const initial=sim(f,0)
 const p=hero?classic(f,f.duel.pose,0,false):f.duel.pose
 close(dist(initial.head,physics.ringWorld(p.head)),0)
 close(dist(initial.chest,physics.ringWorld(p.chest)),0)
 const mat=sim(f,56)
 const rest=sim(f,56)
 assert.deepEqual(mat,rest)
 assert.ok(mat.head[1]>.142&&mat.head[1]<.249)
 const post=a=>a.arms.find(r=>r.support>.95)
 if(count===1){
   assert.ok(post(mat)&&mat.legs.some(l=>l.pitch===0))
   assert.ok(mat.arms.some(r=>r.fist[1]>.35))
 }
 if(count===2){
   const slide=sim(f,initial.impactFrame+1)
   const i=mat.arms.findIndex(r=>r.support>.2&&r.support<.5)
   assert.ok(i>=0&&slide.arms[i].support>.9)
   assert.ok(dist(mat.arms[i].fist,slide.arms[i].fist)>.05)
   slides++
 }
 if(count===3){
   assert.ok(mat.arms.every(r=>!r.support&&r.fist[1]<.18))
   // The scored frame stays frozen, including the end of the TKO insert.
   for(const reduced of [false,true]){
     const tick=reduced?46:103
     const pose=sim(f,tick,0,reduced)
     const terminal=fallPose(Object.getPrototypeOf(f),hero,0,reduced,
       hero?classic(f,f.duel.pose,0,reduced):f.duel.pose)
     assert.deepEqual(terminal,pose)
   }
 }
 for(let i=0;i<2;i++)if(mat.arms[i].fist[1]<.18){
   const gap=clearance(mat.arms[i],hero,i,title&&!hero?bulk:0)
   minGap=Math.min(minGap,gap);maxGap=Math.max(maxGap,gap)
   assert.ok(gap>-.95&&gap<2.5,'Cuero '+[id,hero,i,count,gap])
   contacts++
 }
 let prev
 for(let t=0;t<=end;t++){
   const a=sim(f,t,count===3?0:t/end)
   if(prev)assert.ok(dist(a.eye,prev.eye)<.17)
   if(a.blend===1){
     const n=new T.Vector3(0,.167214*(1+.72*extra),-.010144*(1+.63*bulk)).applyQuaternion(a.thorax)
     if(hero)n.applyAxisAngle(Y,Math.PI)
     close(n.add(new T.Vector3(...a.chest)).distanceTo(new T.Vector3(...a.head)),Math.hypot(.135+.182*extra,.065))
   }
   for(let i=0;i<2;i++){
     const {hip,knee,ankle}=a.legs[i],{shoulder,elbow,fist}=a.arms[i]
     close(dist(hip,knee),.426*stature);close(dist(knee,ankle),.426*stature)
     close(dist(shoulder,elbow),.405*reach);close(dist(elbow,fist),.444*reach)
     assert.ok(knee[1]>.066&&ankle[1]>.12&&elbow[1]>.094&&fist[1]>.132)
     assert.ok(dist(fist,knee)>.22&&dist(fist,ankle)>.22)
     if(prev){
       assert.ok(dist(elbow,prev.arms[i].elbow)<.19)
       assert.ok(dist(knee,prev.legs[i].knee)<.12)
       if(knee[1]<.06701&&prev.legs[i].knee[1]<.06701)
         drift=Math.max(drift,dist(knee,prev.legs[i].knee))
     }
   }
   prev=a;frames++
 }
 if(count!==3)close(prev.blend,0)
 const before=JSON.stringify([f[f.down],f.duel.pose,f.duel.last,f.duel.homeHit])
 const sample=fallPose(f,hero,.5,true)
 assert.deepEqual(sample,fallPose(f,hero,.5,true))
 assert.equal(before,JSON.stringify([f[f.down],f.duel.pose,f.duel.last,f.duel.homeHit]))
}
for(let n=0;n<23;n++){
 const title=n>=18,id=title?n-5:n
 for(const hero of [false,true]){
   for(const key of hero?[1,2]:[1,2,4,8,513,514,1025,1026]){
     for(const count of [1,2,3]){
       const f=state(id,hero,key,title,!(key%2),count)
       assert.equal(f.duel.card,title?cartel[id].campaign:cartel[id])
       verify(f,hero,id,title,count)
     }
   }
 }
}
assert.ok(drift<.001)
console.log('Pulso · tres caídas por asalto',{frames,contacts,slides,driftMM:drift*1000,gloveMM:[minGap,maxGap]})
