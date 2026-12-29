// The editable source lives next to the four-layer asset. This module
// is only linked into Pulso. Unpack the two visible layers on demand.
import * as T from 'three'
import {MeshoptDecoder} from 'meshoptimizer/decoder'
const groups=[]
let table,ready=false
if(typeof PULSO_RX==='string'&&MeshoptDecoder.supported){
  MeshoptDecoder.ready.then(()=>{ready=true},e=>console.warn('Pulso · anatomía',e))
}
export const available=()=>ready
function layers(){
  const binary=atob(PULSO_RX),bytes=new Uint8Array(binary.length)
  for(let i=0;i<bytes.length;i++)bytes[i]=binary.charCodeAt(i)
  const stream=new DataView(bytes.buffer)
  if(stream.getUint32(0)!==0x50525832)throw Error('RX · formato')
  const list=[]
  let start=4
  for(let id=0;id<4;id++){
    const [n,count,nv,ni]=[0,4,8,12].map(i=>stream.getUint32(start+i,true))
    start+=16
    list.push({n,count,v:bytes.subarray(start,start+nv),i:bytes.subarray(start+nv,start+nv+ni)})
    start+=nv+ni
  }
  if(start!==bytes.length)throw Error('RX · longitud')
  return list
}
function unpack(id){
  table??=layers()
  const {n,count,v,i}=table[id]
  const data=new Uint8Array(n*16),indices=new Uint16Array(count)
  MeshoptDecoder.decodeVertexBuffer(data,n,16,v)
  MeshoptDecoder.decodeIndexBuffer(new Uint8Array(indices.buffer),count,2,i)
  const mm=new Int16Array(data.buffer),unit=new Int8Array(data.buffer)
  const positions=new Float32Array(n*3),normals=new Int8Array(n*3)
  const material=new Uint8Array(4*n),bind=new Uint8Array(2*n)
  for(let k=0;k<n;k++){
    const offset=k*16
    for(let axis=0;axis<3;axis++){
      positions[k*3+axis]=mm[8*k+axis]*.00005
      normals[k*3+axis]=unit[offset+6+axis]
    }
    material[k*4]=data[offset+9]
    material[k*4+1]=data[offset+14]
    material[k*4+2]=data[offset+13]
    material[k*4+3]=data[offset+12]
    bind[k*2]=data[offset+10]
    bind[k*2+1]=data[offset+11]
  }
  const g=new T.BufferGeometry()
  g.setIndex(new T.BufferAttribute(indices,1))
  g.setAttribute('position',new T.BufferAttribute(positions,3))
  g.setAttribute('normal',new T.BufferAttribute(normals,3,true))
  g.setAttribute('layer',new T.BufferAttribute(material,4,false))
  g.setAttribute('uv',new T.BufferAttribute(bind,2,true))
  g.name=['Bóveda y mandíbula','Músculos de la cara','Caja torácica','Músculos del tórax'][id]
  return g
}
export function layersFor(high){
  if(!ready)return null
  const start=high?0:2
  return groups[start]??=[unpack(start),unpack(start+1)]
}
