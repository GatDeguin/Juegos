import * as T from 'three'
import fs from 'node:fs'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import assert from 'node:assert/strict'
import {approachPath} from '../src/apogeo/approach.js'
const data=fs.readFileSync('src/apogeo/assets/iss.glb')
// Geometry only. The browser decodes textures separately.
const loader=new GLTFLoader()
loader.register(parser=>({name:'geometry',loadMaterial:()=>Promise.resolve(new T.MeshBasicMaterial())}))
globalThis.self=globalThis
const iss=(await loader.parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'')).scene
iss.updateMatrixWorld()
const v=(...a)=>new T.Vector3(...a)
function measure(path){
 const samples=path.getSpacedPoints(500)
 const box=new T.Box3().setFromPoints(samples).expandByScalar(1)
 const distances=samples.map(()=>1)
 const index=new T.Box3(),hit=new T.Vector3(),tri=new T.Triangle()
 let meshes=0
 iss.traverse(o=>{
  if(!o.isMesh)return
  meshes++
  if(!box.intersectsBox(index.setFromObject(o)))return
  const g=o.geometry,attr=g.attributes.position,vertex=i=>g.index?g.index.getX(i):i
  for(let i=0;i<(g.index?.count||attr.count);i+=3){
    tri.setFromAttributeAndIndices(attr,vertex(i),vertex(i+1),vertex(i+2))
    for(const p of [tri.a,tri.b,tri.c])p.applyMatrix4(o.matrixWorld)
    index.setFromPoints([tri.a,tri.b,tri.c])
    if(!index.intersectsBox(box))continue
    for(let j=0;j<samples.length;j++){
     const pt=samples[j]
     if(index.distanceToPoint(pt)>=distances[j])continue
     distances[j]=Math.min(distances[j],tri.closestPointToPoint(pt,hit).distanceTo(pt))
    }
  }
 })
 assert.ok(meshes>0)
 const min=Math.min(...distances),idx=distances.indexOf(min)
 const step=path.getLength()/500
 // Half a sample spacing and a 10 cm margin for head motion.
 const clearance=min-step*.5-.10
 return {min,clearance,idx}
}

for(let i=0;i<4;i++)for(const side of [-1,1]){
 const path=approachPath(i,side),{min,clearance,idx}=measure(path)
 console.log(i+1,side,'mínimo muestreado (m, tope 1)',min.toFixed(3),'libre con margen',clearance.toFixed(3))
 assert.ok(clearance>.52,JSON.stringify({i,side,min,clearance,idx}))
}
