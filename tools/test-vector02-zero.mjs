import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'
import {readFileSync} from 'node:fs'

// Misma geometría cuantizada y mismos pivotes que el juego. Barrer la
// animación incluso cuando la cámara se inclina al entrar a una estación.
const src=buildSync({bundle:true,format:'esm',write:false,stdin:{
 resolveDir:'src/vector02',contents:"export {partner} from './riel.js';export {Scene,PerspectiveCamera,Vector3} from 'three'"
}})
const {partner,Scene,PerspectiveCamera,Vector3}=await import('data:text/javascript;base64,'+Buffer.from(src.outputFiles[0].contents).toString('base64'))
const [frame,optic,foil]=JSON.parse(readFileSync('tools/vector02-parts/parts.json','utf8')).parts['24_zero'].items
const scene=new Scene(),cam=new PerspectiveCamera(58,16/9,.04,175)
const rig=partner(scene,cam),pod=scene.getObjectByName('Zero')
const [body,eye,wings]=['zbody','zeye','zwing'].map(k=>pod.getObjectByName('VZ02/'+k))
const v=new Vector3(),point=new Vector3()
for(const [model,item] of [[body,frame],[eye,optic],[wings,foil]]){
 const [x,y,z]=item.at
 assert.ok(model.position.distanceTo(v.set(item===foil?0:x,z,-y))<1e-6)
}
const a=wings.geometry.attributes.position,idx=wings.geometry.index
const half=a.count/2
for(let i=0;i<half;i++){
 assert.ok(a.getX(i)>0)
 assert.equal(a.getX(i),-a.getX(half+i))
 assert.equal(a.getY(i),a.getY(half+i))
 assert.equal(a.getZ(i),a.getZ(half+i))
}
for(let i=0;i<idx.count/2;i+=3){
 for(const j of [0,1,2])assert.equal(idx.getX(idx.count/2+i+j),half+idx.getX(i+[1,0,2][j]))
}
const tris=[body,eye,wings].reduce((n,m)=>n+m.geometry.index.count/3,0)
assert.ok(tris<=14000)
const g={sector:{index:0,job:''},file:{},aim:{x:.5,y:.5},phase:'travel',progress:0}
let frames=0,margin=1
for(const hz of [30,60,120]){
 for(const phase of ['travel','fight','task']){
   g.phase=phase;g.sector.job=phase==='task'?'verify':''
   const duration=phase==='travel'?1.96:5
   for(let i=1;i<=duration*hz;i++){
     const t=i/hz
     g.progress=t/duration
     g.aim.x=.5+.5*Math.sin(t*3);g.aim.y=.5-.5*Math.cos(t*2)
     g.relay=phase==='fight'?duration-t+.02:0
     cam.position.set(t,1.55+t*.05,-3*t)
     cam.rotation.set(-.16,.21,Math.sin(t)*.07)
     cam.updateMatrixWorld()
     rig.update(g,t,1/hz)
     if(t<.4)continue
     frames++
     assert.ok(pod.visible&&g.zeroLink?.alpha===1)
     assert.ok(Math.max(Math.abs(eye.rotation.x),Math.abs(eye.rotation.y))<=8*Math.PI/180)
     const {x,y,z,w}=wings.material.userData.fold
     for(const [side,cos,sin] of [[1,x,y],[-1,z,w]]){
       assert.ok(Math.abs(Math.atan2(sin,cos))<=9*Math.PI/180)
       const [tx,ty]=foil.planform[2],arm=side*(tx-foil.at[0])
       const xy=v.set(side*foil.at[0]+arm*cos,arm*sin,foil.at[1]-ty).applyMatrix4(wings.matrixWorld).project(cam)
       margin=Math.min(margin,(1+xy.x)/2)
       assert.ok(xy.x>-.996&&xy.x<-.25&&Math.abs(xy.y)<.8,'Ala fuera de cuadro o invasión de la mira')
     }
     if(phase==='task'){
       assert.equal(g.zeroLink.code,'7C-41')
       const p=point.set(0,-.101,.149).applyMatrix4(body.matrixWorld).project(cam)
       assert.ok(Math.abs(p.x-(2*g.castX-1))<1e-6&&Math.abs(p.y-(1-2*g.castY))<1e-6)
     }else assert.equal(g.castX,null)
   }
   g.phase='fight';g.relay=0
   for(let i=0;i<hz;i++)rig.update(g,i/hz,1/hz)
   assert.ok(!pod.visible&&!g.zeroLink&&g.castX===null)
 }
}
g.reduced=true;g.phase='travel';g.file.chip='vector'
rig.update(g,0,1/60)
const frozen=eye.matrixWorld.clone()
rig.update(g,4,1/60)
assert.ok(frozen.equals(eye.matrixWorld))
assert.equal(g.zeroLink.code,'Q-17')
g.sector.job='vera';g.terminal=true;g.phase='task'
rig.update(g,5,1/60)
assert.ok(!pod.visible&&!g.zeroLink)
rig.dispose()
assert.equal(scene.children.length,0)
console.log({frames,triangles:tris,margin1600:Math.floor(margin*1600)})
