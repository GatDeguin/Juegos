// Blender's four native groups stay independent so the visible region
// can be decoded alone. Reordering, quantisation and pose data are final.
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {MeshoptEncoder as pack} from 'meshoptimizer/encoder'
import {MeshoptDecoder as unpack} from 'meshoptimizer/decoder'

const input=fs.readFileSync(process.argv[2])
const config=JSON.parse(fs.readFileSync(new URL('parts.json',import.meta.url),'utf8'))
const output=process.argv[3]||fileURLToPath(new URL('../../'+config.output,import.meta.url))
await Promise.all([pack.ready,unpack.ready])
assert.equal(input.toString('ascii',0,4),'RXA2')
let read=4
const chunks=[Buffer.from('PRX2')],stride=16
for(const region of Object.keys(config.focus)){
  let total=0
  for(const layer of ['skeleton','soft']){
    const nv=input.readUInt32LE(read),ni=input.readUInt32LE(read+4)
    read+=8
    const data=input.subarray(read,read+nv*stride)
    read+=nv*stride
    const ix=Uint32Array.from(new Uint16Array(input.buffer,input.byteOffset+read,ni))
    read+=ni*2
    const [map,n]=pack.reorderMesh(ix,true,true)
    assert(n<=nv&&n>0&&n<65536&&ni%3===0)
    const reordered=Buffer.alloc(n*stride)
    for(let i=0;i<nv;i++){
      if(map[i]===0xffffffff)continue
      data.copy(reordered,map[i]*stride,i*stride,i*stride+stride)
    }
    const vertices=pack.encodeVertexBufferLevel(reordered,n,stride,3)
    const triangles=pack.encodeIndexBuffer(new Uint8Array(ix.buffer),ni,4)
    const check=Buffer.alloc(n*stride),roundtrip=new Uint16Array(ni)
    unpack.decodeVertexBuffer(check,n,stride,vertices)
    unpack.decodeIndexBuffer(new Uint8Array(roundtrip.buffer),ni,2,triangles)
    assert(check.equals(reordered))
    for(let i=0;i<ni;i+=3){
      // meshopt cyclically rotates some triangles. Winding must survive.
      const turn=ix[i]===roundtrip[i]?0:ix[i+1]===roundtrip[i]?1:2
      for(let j=0;j<3;j++)assert.equal(ix[i+(turn+j)%3],roundtrip[i+j])
    }
    for(let i=0;i<n;i++){
      const pos=i*stride
      const axis=[0,1,2].map(k=>reordered.readInt16LE(pos+2*k)/20)
      assert(axis.every((a,k)=>a>=config.focus[region].lo[k]&&a<=config.focus[region].hi[k]))
      const normal=Math.hypot(...[6,7,8].map(k=>reordered.readInt8(pos+k)))
      assert(Math.abs(normal-127)<1)
      assert(reordered[pos+9]<config.surfaces.length)
    }
    total+=ni/3
    const header=Buffer.alloc(16)
    ;[n,ni,vertices.length,triangles.length].forEach((v,i)=>header.writeUInt32LE(v,i*4))
    chunks.push(header,vertices,triangles)
    console.log(region,layer,n,'vertices',ni/3,'triangles',vertices.length+triangles.length,'bytes')
  }
  assert(total<=config.focus[region].maxTriangles)
}
assert.equal(read,input.length)
const buf=Buffer.concat(chunks)
fs.writeFileSync(output,buf)
console.log('RX',buf.length,'bytes')
