// Deterministic comparison of the texture layout / escape links against a
// brute-force reference. This also exercises coincident and degenerate bounds.
import {Vector3,Ray} from 'three'
import {strict as assert} from 'node:assert'
import {tree} from '../src/apogeo/partition.js'
let seed=726183
const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const xyz=()=>new Vector3(random()-.5,random()-.5,random()-.5)
const v=()=>new Vector3()
const faces=[]
for(let i=0;i<4021;i++){
 const origin=i<4010?xyz().multiplyScalar(7):v()
 const u=i<4010?xyz():v().set(1,0,0),w=i<4010?xyz():v().set(0,1,0)
 faces.push(...origin.toArray(),i,...u.toArray(),0,...w.toArray(),0)
}
const src=new Float32Array(faces)
const groups=[[0,3999],[3999,3999],[3999,4010],[4010,4021]]
const bvh=tree(src,groups)
const ray=new Ray(),a=v(),b=v(),c=v(),p=v()
const {bounds}=bvh
let visits=0,max=0,hits=0,queries=0
function distance(data,first,last,best){
 for(let i=first;i<last;i++){
  const k=12*i
  a.fromArray(data,k);b.fromArray(data,k+4).add(a);c.fromArray(data,k+8).add(a)
  if(ray.intersectTriangle(a,b,c,false,p))best=Math.min(best,p.distanceTo(ray.origin))
 }
 return best
}
for(let j=0;j<groups.length;j++){
 const [start,end]=groups[j],range=bvh.ranges[j]
 for(let i=0;i<1170;i++){
  ray.origin.copy(xyz().multiplyScalar(i%2?9:4))
  ray.direction.copy(i%3?xyz():v().set(0,0,-1)).normalize()
  const brute=distance(src,start,end,Infinity)
  let node=range.x,best=Infinity,t=0
  while(node<range.y){
   let l=0,h=best
   for(let j=0;j<3;j++){
    const u=ray.origin.getComponent(j),d=ray.direction.getComponent(j)||1e-12
    const lo=(bounds[8*node+j]-u)/d,hi=(bounds[8*node+j+4]-u)/d
    l=Math.max(l,Math.min(lo,hi));h=Math.min(h,Math.max(lo,hi))
   }
   const skip=bounds[node*8+3],count=bounds[node*8+7]
   t++
   if(l<=h&&skip<0)best=distance(bvh.faces,-skip-1,count-skip-1,best)
   const next=l>h&&skip>0?skip:node+1
   assert.ok(next>node&&next<=range.y)
   node=next
  }
  visits+=t;max=Math.max(max,t);queries++
  if(brute!==Infinity)hits++
  assert.equal(best,brute)
 }
}
assert.ok(hits>100)
console.log({queries,hits,depth:bvh.depth,averageNodes:visits/queries,max})
