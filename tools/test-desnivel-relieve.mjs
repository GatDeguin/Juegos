import assert from 'node:assert/strict'
import {kiln,facade} from '../src/desnivel/terracotta.mjs'
import {streetTrees} from '../src/desnivel/park.js'

const {w,albedo,normals}=kiln()
assert.equal(albedo.length,w*w*4)
assert.equal(normals.length,w*w*4)
assert.deepEqual(kiln().albedo,albedo)
let maxError=0
for(let i=0;i<normals.length;i+=4){
  const len=Math.hypot(normals[i]-128,normals[i+1]-128,normals[i+2]-128)
  maxError=Math.max(maxError,Math.abs(len-127))
  assert.ok(normals[i+2]>128&&normals[i+3]===255&&albedo[i+3]===255)
}
assert.ok(maxError<.9)

let checks=0
for(const side of [-1,1])for(const front of [true,false])for(const u of [.005,.505])for(const v of [.005,.505]){
  const panels=[],boxes=[]
  facade({quad(m,a,b,c,d,color,uv){
    for(const p of [a,b,c,d])assert.ok(p.every(Number.isFinite))
    if(m==='wall')panels.push({a,c,uv})
  },box(...args){boxes.push(args)}},0,0,0,front?11*side:0,front?0:-12,13,front?0:-side,front?1:0,0xffffff,[u,v,u+.49,v+.49])
  const depth=p=>front?p[2]:-side*p[0]
  assert.equal(panels.filter(q=>depth(q.a)===-.155).length,8)
  assert.equal(boxes.length,24)
  let area=0
  // Para cada celda entre cortes del atlas debe existir una sola pieza.
  const cuts=i=>[...new Set(panels.flatMap(q=>[q.uv[i],q.uv[i+2]]))].sort((a,b)=>a-b)
  const xs=cuts(0),ys=cuts(1)
  for(let j=1;j<ys.length;j++)for(let i=1;i<xs.length;i++){
    const x=(xs[i-1]+xs[i])/2,y=(ys[j-1]+ys[j])/2
    const items=panels.filter(({uv:[a,b,c,d]})=>x>a&&x<c&&y>b&&y<d)
    assert.equal(items.length,1)
    const {a,c}=items[0]
    assert.equal(depth(a),depth(c))
    assert.ok(depth(a)>=-.155&&depth(a)<=0)
    area+=(xs[i]-xs[i-1])*(ys[j]-ys[j-1])
  }
  assert.ok(Math.abs(area-.49**2)<1e-8)
  checks++
}

let points=0,zMin=Infinity,zMax=-Infinity,xMin=Infinity
for(const side of [-1,1]){
  streetTrees({quad(m,a,b,c,d){
    // Incluir la excursión máxima del viento en la envolvente.
    const crown=m==='crown'
    for(const [x,y,z] of [a,b,c,d]){
      assert.ok([x,y,z].every(Number.isFinite))
      zMin=Math.min(zMin,z-(crown?.011:0))
      zMax=Math.max(zMax,z+(crown?.011:0))
      xMin=Math.min(xMin,x*side-(crown?.065:0))
      points++
    }
  },box(x,y,z,w,h,d){
    zMin=Math.min(zMin,z-d/2)
    zMax=Math.max(zMax,z+d/2)
    xMin=Math.min(xMin,x*side-w/2)
  }},side)
}
const tram=-756.68-1.36*.8,wall=-760+.22
assert.ok(points>1000&&xMin>4.7&&zMin>wall&&zMax<tram)
console.log({checks,points,wallClearance:zMin-wall,tramClearance:tram-zMax,trackClearance:xMin-4.7,maxError})
