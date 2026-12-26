import * as T from 'three'
import {tree,width} from './partition.js'

function texture(bytes){
 const tex=new T.DataTexture(bytes,width,bytes.length/(width*4),T.RGBAFormat,T.FloatType)
 tex.needsUpdate=true
 return tex
}

// Allow a user to cancel the first launch while the station is partitioned.
// Keep the input for a local retry if blob workers are blocked by the host.
async function partition(triangles,roots){
 const source=globalThis.orbitPack?.partition
 if(!source||typeof Worker==='undefined')return tree(triangles,roots)
 const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}))
 let worker
 try{
  worker=new Worker(url)
  return await new Promise((resolve,reject)=>{
   worker.onmessage=e=>resolve(e.data)
   worker.onerror=e=>{e.preventDefault();reject(e)}
   worker.onmessageerror=reject
   worker.postMessage({triangles,roots})
  })
 }catch{
  return tree(triangles,roots)
 }finally{
  worker?.terminate()
  URL.revokeObjectURL(url)
 }
}

const side=256,field=2048*2048
function atlas(maps){
 const pixels=new Uint8Array(side*side*4*Math.max(1,maps.size))
 if(maps.size){
  const plane=document.createElement('canvas')
  plane.width=plane.height=side
  const ctx=plane.getContext('2d',{willReadFrequently:true})
  ctx.imageSmoothingQuality='high'
  for(const [map,index] of maps){
   ctx.setTransform(1,0,0,map.flipY?-1:1,0,map.flipY?side:0)
   ctx.clearRect(0,0,side,side)
   ctx.drawImage(map.image,0,0,side,side)
   pixels.set(ctx.getImageData(0,0,side,side).data,(index-1)*side*side*4)
  }
 }
 const tex=new T.DataArrayTexture(pixels,side,side,Math.max(1,maps.size))
 tex.colorSpace=T.SRGBColorSpace;tex.magFilter=tex.minFilter=T.LinearFilter
 tex.needsUpdate=true
 return tex
}
const fixed=x=>Math.round(Math.min(1,Math.max(0,x))*2047)
const coord=(uv,i,key)=>fixed(uv.getX(i))+2048*fixed(uv.getY(i))+field*(key&3)

// Store a position and two edges per face, with either linear RGB or
// three 11+11 bit UV pairs and a shared 6-bit texture layer in the w's.
export function acceleration(groups,space=null,background=false){
 const maps=new Map(),work=[]
 let capacity=0
 for(const group of groups){
  const meshes=[]
  for(const root of group){
   root.updateWorldMatrix(true,true)
   root.traverse(o=>{
    if(!o.isMesh||o.material.transparent)return
    const {index,attributes}=o.geometry
    capacity+=(index||attributes.position).count/3
    meshes.push(o)
   })
  }
  work.push(meshes)
 }
 const data=new Float32Array(capacity*12)
 const a=new T.Vector3(),b=a.clone(),c=a.clone(),cross=a.clone()
 let offset=0
 const roots=work.map(meshes=>{
  const start=offset/12
  for(const mesh of meshes){
   const {geometry:g,matrixWorld,material:m}=mesh
   const matrix=space?new T.Matrix4().multiplyMatrices(space,matrixWorld):matrixWorld
   const {position,uv}=g.attributes,idx=g.index
   const size=(idx||position).count
   const map=m.map&&uv?m.map:null
   if(map&&!maps.has(map)&&maps.size<63)maps.set(map,maps.size+1)
   const layer=maps.get(map)||0
   for(let i=0;i<size;i+=3){
    const ia=idx?idx.getX(i):i,ib=idx?idx.getX(i+1):i+1,ic=idx?idx.getX(i+2):i+2
    a.fromBufferAttribute(position,ia).applyMatrix4(matrix)
    b.fromBufferAttribute(position,ib).applyMatrix4(matrix).sub(a)
    c.fromBufferAttribute(position,ic).applyMatrix4(matrix).sub(a)
    if(cross.crossVectors(b,c).lengthSq()<1e-15)continue
    a.toArray(data,offset);b.toArray(data,offset+4);c.toArray(data,offset+8)
    if(layer){
     data[offset+3]=coord(uv,ia,layer)
     data[offset+7]=coord(uv,ib,layer>>2)
     data[offset+11]=coord(uv,ic,layer>>4)
    }else{
     data[offset+3]=m.userData.visor?-1:m.color.r;data[offset+7]=m.color.g;data[offset+11]=m.color.b
    }
    offset+=12
   }
  }
  return [start,offset/12]
 })
 const triangles=data.subarray(0,offset)
 const result=background?partition(triangles,roots):tree(triangles,roots)
 const albedo=atlas(maps)
 function pack({bounds,faces,ranges,depth,count,nodes}){
  return {bounds:texture(bounds),faces:texture(faces),albedo,ranges,
   stats:{triangles:count,nodes,depth,layers:maps.size,bytes:bounds.byteLength+faces.byteLength+maps.size*side*side*4}}
 }
 return background?result.then(pack):pack(result)
}
