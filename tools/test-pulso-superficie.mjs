// Check area normals against the same indexed smooth surface in Three.
// Exercise bent forearms, legs, seams, entirely collapsed rows and zero-area
// triangles. The reference implementation is used only in this test.
import * as T from 'three'
import assert from 'node:assert/strict'
import {packets,support} from '../src/puerto/support.mjs'
import {accumulateSurface,gridNormals} from '../src/puerto/surface.mjs'
const totals=[0,0]
let vertices=0,peak=0,relative=0
for(const [n,m] of [[36,52],[24,32]]){
  const sample=new T.PlaneGeometry(1,1,n,m)
  const p=sample.attributes.position,out=sample.attributes.normal.array,ix=sample.index.array
  const prior=p.array.slice(),delta=out.slice(),check=out.slice()
  const v=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3()
  function cross(list,i,j,k){
    v.fromArray(list,i)
    return a.fromArray(list,j).sub(v).cross(b.fromArray(list,k).sub(v))
  }
  for(let q=0;q<100;q++){
    prior.set(p.array)
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const t=j/m,theta=Math.PI*2*i/n,r=.082*Math.min(1,t*20,(1-t)*12)
      const flex=t*Math.sin(q*.23)*1.4,d=t-.5
      p.setXYZ(i+j*(n+1),r*Math.cos(theta)*Math.cos(flex)+d*Math.sin(flex),
        d*Math.cos(flex)-r*Math.cos(theta)*Math.sin(flex),r*Math.sin(theta))
    }
    sample.computeVertexNormals()
    const expected=out.slice()
    gridNormals(sample)
    accumulateSurface(delta,p.array,ix,prior)
    check.fill(0)
    for(let i=0;i<ix.length;i+=3){
      const I=ix[i]*3,J=ix[i+1]*3,K=ix[i+2]*3
      const {x,y,z}=cross(p.array,I,J,K)
      cross(prior,I,J,K)
      for(let j=i;j<i+3;j++){
        const k=ix[j]*3
        check[k]+=x-a.x;check[k+1]+=y-a.y;check[k+2]+=z-a.z
      }
    }
    for(let i=0;i<delta.length;i++){
      peak=Math.max(peak,Math.abs(out[i]-expected[i]))
      relative=Math.max(relative,Math.abs(delta[i]-check[i]))
    }
    vertices+=out.length/3
  }
  const trials=[[],[]]
  for(let n=0;n<11;n++)for(const t of n%2?[1,0]:[0,1]){
    const start=performance.now()
    for(let k=0;k<150;k++)t?gridNormals(sample):sample.computeVertexNormals()
    trials[t].push((performance.now()-start)/150)
  }
  for(let i=0;i<2;i++)totals[i]+=2*trials[i].sort((a,b)=>a-b)[5]
}
assert.ok(peak<2e-7&&relative<1e-9)
// The replay uses the furthest supporting vertex on each side of the
// glove, with its previous score as the bound for the thumb. A shortened
// active range, duplicate slots and axis-aligned contacts must not change it.
let directions=0
for(const count of [1,31,32,33,67,1296,4452,7037]){
  const p=new Float32Array(3*count)
  for(let i=0;i<count;i++){
    const a=.19*i,r=.17*Math.sin(.013*i)
    p[3*i]=r*Math.cos(a);p[3*i+1]=.019*(i%43);p[3*i+2]=r*Math.sin(a)
  }
  p.set(p.subarray(0,3),p.length-3)
  let bounds
  for(let k=0;k<100;k++){
    const n=3*Math.max(1,count-k%11)
    bounds=packets(p,n,bounds)
    const x=k%7?Math.sin(.27*k):0,y=k%4?Math.cos(.13*k):0,z=k%3?Math.sin(1.13*k):0
    const shift=k%9*.017,base=k%5===0?.09:-Infinity
    let best=base,slot=-1
    for(let j=0;j<n;j+=3){
      const v=p[j]*x+p[j+1]*y+p[j+2]*z+shift
      if(v>best){best=v;slot=j}
    }
    assert.equal(support(p,n,bounds,x,y,z,shift,base),slot)
    assert.equal(support(p,n,bounds,x,y,z,shift,best),-1)
    directions+=2
  }
}
console.log({vertices,directions,peak,relative,msPerFourMeshes:totals})
