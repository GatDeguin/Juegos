import assert from 'node:assert/strict'
import * as T from 'three'
import {orbit,swell} from '../src/brava/swell.mjs'
import {fittedPanel,wetWeave} from '../src/brava/neoprene.js'
import {fracture} from '../src/brava/skerries.js'
import {lightningMap} from '../src/brava/lightning.js'
import {densityVolume,discharge} from '../src/brava/weather.js'
import {coastalProbe} from '../src/brava/bounce.js'

let minJ=1,maxJ=1,inverse=0,detError=0
const e=.0001
for(let i=0;i<5000;i++){
 const x=-6+7.4*(i%137)/136,d=(i*3.718)%390,t=i*.009
 const p=orbit(x,d,t)
 const l=orbit(x-e,d,t),r=orbit(x+e,d,t),a=orbit(x,d-e,t),b=orbit(x,d+e,t)
 const det=((r.x-l.x)*(b.d-a.d)-(r.d-l.d)*(b.x-a.x))/(4*e*e)
 detError=Math.max(detError,Math.abs(det-p.jacobian))
 minJ=Math.min(minJ,p.jacobian);maxJ=Math.max(maxJ,p.jacobian)
 if(x>=-1.35)inverse=Math.max(inverse,Math.abs(swell(p.x,p.d,t)-p.height))
}
assert.ok(minJ>0&&minJ<.8&&maxJ>1.1)
assert.ok(detError<1e-6&&inverse<.0001,'Gerstner')

// Each Voronoi cell is convex. Check ownership of every vertex and
// conservation of the total projected area before the individual bevels.
const sites=[[.51,.5],[.74,-.3],[-1.75,.4],[-.91,.27],[-.74,-.72],[1.32,.2]]
let area=0
for(const [i,cell] of fracture(sites,2,1).entries()){
 assert.ok(cell.length>=3)
 for(const [j,[x,y]] of cell.entries()){
   const distance=([a,b])=>(a-x)**2+(b-y)**2
   assert.ok(sites.every(s=>distance(sites[i])<=distance(s)+1e-9))
   const [u,v]=cell[(j+1)%cell.length]
   area+=(x*v-y*u)*.5
 }
}
assert.ok(Math.abs(area-8)<1e-8)

// A synthetic sleeve is shortened, stretched, then shortened again.
// Replaying the first pose must recover all folds and keep both seams pinned.
const width=48,rows=Array.from({length:13},(_,i)=>[i/15,.16,.16])
const solve=fittedPanel(rows,width)
function testPanel(span){
 const p=new Float32Array(3*width*rows.length)
 for(let i=0;i<p.length/3;i++){
   const a=2*Math.PI*(i%width)/width
   p.set([.16*Math.sin(a),span*rows[Math.floor(i/width)][0],.16*Math.cos(a)],3*i)
 }
 const q=p.slice()
 solve(q)
 let max=0
 for(let i=0;i<q.length;i+=3){
   const d=Math.hypot(q[i]-p[i],q[i+1]-p[i+1],q[i+2]-p[i+2])
   if(i<3*width||i>=q.length-3*width)assert.equal(d,0)
   assert.ok(d<=.009001&&Math.hypot(q[i],q[i+2])>.159999)
   max=Math.max(max,d)
 }
 return {max,q}
}
const folded=testPanel(.46)
assert.ok(folded.max>.003)
assert.equal(testPanel(.62).max,0)
assert.deepEqual(testPanel(.46).q,folded.q)
const mat=new T.MeshStandardMaterial()
wetWeave(mat)
assert.ok(mat.normalMap.isDataTexture&&mat.roughnessMap.isDataTexture)
assert.ok(new Set(mat.roughnessMap.image.data.filter((_,i)=>i%4===1)).size>55)
const volume=densityVolume()
assert.ok(volume.isData3DTexture&&new Set(volume.image.data).size>100)
for(let i=0;i<2700;i++){
 const t=i/60
 assert.equal(discharge(t,false,false),0)
 assert.equal(discharge(t,true,true),0)
 assert.ok(discharge(t,true,false)>=0&&discharge(t,true,false)<1)
}
assert.ok(discharge(6.28,true,false)>.5)
// Re-seeking the first storm frame restores both its angular light map
// and the direction of the specular glints, even after another flash.
const bolt=lightningMap()
bolt.strike(1)
const map=bolt.texture.image.data.slice(),anchors=bolt.ends.clone()
const revision=bolt.texture.version
assert.ok(map.some(n=>n>220))
bolt.strike(1)
assert.equal(bolt.texture.version,revision)
for(const pulse of [2,3,4]){
 bolt.strike(pulse)
 assert.notDeepEqual(bolt.texture.image.data,map)
 assert.ok(Math.abs(bolt.ends.y-Math.atan(-.2782))>.055)
}
bolt.strike(1)
assert.deepEqual(bolt.texture.image.data,map)
assert.deepEqual(bolt.ends,anchors)
const {probe,update}=coastalProbe()
update(false,0,false)
const air=probe.sh.toArray()
update(true,1,false)
assert.notDeepEqual(probe.sh.toArray(),air)
assert.ok(probe.sh.toArray().every(Number.isFinite))
update(true,0,true)
assert.equal(probe.intensity,0)
console.log({minJ,maxJ,inverse,detError,area,fold:folded.max})
