// node tools/test-pulso-peinado.mjs --optimize
// Measure in bind space between skin triangles and the base of the crop.
// Fit on one side, and use the other temple and fringe to check the curve.
import * as T from 'three'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {anchoredHair,groom,fadeCrop,strandPlanes,strandFit} from '../src/boxing-hair.js'
import {cutProfile,combFit} from '../src/vision/nuca.mjs'
const b=readFileSync(new URL('../src/props/ring.bin',import.meta.url)),start=4+b.readUInt32LE(0)
const {parts}=JSON.parse(b.subarray(4,start))
function read(name){
  const [o,n,nf]=parts[name],g=new T.BufferGeometry(),positions=[],normals=[],uv=[]
  let at=start+o
  for(let i=0;i<n;i++){
    for(let k=0;k<3;k++){
      positions.push(b.readInt16LE(at+k*2)*.000053)
      normals.push(b.readInt8(at+6+k)/127)
    }
    uv.push(b.readUInt16LE(at+10)/65535,b.readUInt16LE(at+12)/65535)
    at+=name==='body'?22:14
  }
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(Array.from({length:nf},(_,i)=>b.readUInt16LE(at+2*i)))
  return g
}
const V=()=>new T.Vector3(),body=read('body'),patch=[]
for(let i=0;i<body.index.count;i+=3){
  const face=[0,1,2].map(k=>V().fromBufferAttribute(body.attributes.position,body.index.getX(i+k)))
  if(face.every(p=>p.y>1.235&&p.z>-.016))patch.push(face)
}
const origin=new T.Vector3(0,1.325,.082),p=V()
function clearance(q){
  const ray=new T.Ray(origin,q.clone().sub(origin).normalize())
  let gap=Infinity
  for(const face of patch)if(ray.intersectTriangle(...face,false,p)){
    const d=p.sub(q).dot(ray.direction)*-1
    if(Math.abs(d)<Math.abs(gap))gap=d
  }
  return gap
}
const samples=[],locks=[]
let field,bytes=0
for(const cut of [1,2,4]){
  const geo=read('crop'+cut),rest=geo.attributes.position.clone()
  const cap=anchoredHair(geo,new T.MeshStandardMaterial(),new T.Skeleton(),cut)
  const ribbon=groom(geo,cut,null,cap.skeleton).geometry
  assert.equal(geo.attributes.strandPlanes.count,rest.count)
  bytes+=geo.attributes.strandPlanes.array.byteLength
  fadeCrop(cap.material,cut)
  assert.ok(cap.material.alphaToCoverage&&cap.material.depthWrite&&!cap.material.transparent)
  for(const antialias of [false,true]){
    const shader={...T.ShaderLib.standard,uniforms:{}}
    cap.material.onBeforeCompile(shader,{getContext:()=>({getContextAttributes:()=>({antialias})})})
    assert.equal(shader.fragmentShader.includes('#include <alphatest_fragment>'),!antialias)
    assert.equal(shader.uniforms.sweptFringe.value,cut===2)
    assert.equal(shader.uniforms.clipped.value,cut===4?1:0)
    const atlas=shader.uniforms.strandField.value
    if(!field)field=atlas
    assert.equal(atlas,field)
    assert.ok(atlas.generateMipmaps&&atlas.image.data.byteLength<=32768)
  }
  const point=(i,k='position')=>V().fromBufferAttribute(ribbon.attributes[k],i)
  // Use each planted ribbon's width and its mean normal to recover the
  // direction along the scalp, independently from the tip's lift and curl.
  for(let i=0;i<ribbon.attributes.position.count;i+=5){
    const root=point(i).lerp(point(i+1),.5)
    const across=point(i+1).sub(point(i)).normalize()
    const normal=point(i,'normal').lerp(point(i+1,'normal'),.5)
    normal.lerp(point(i+2,'normal').lerp(point(i+3,'normal'),.5),.78).normalize()
    const tangent=across.clone().cross(normal).normalize()
    if(tangent.dot(point(i+2).lerp(point(i+3),.5).sub(root))<0)tangent.negate()
    locks.push({cut,root,across,tangent})
  }
  const {position:g,rootDepth:d,normal:n}=geo.attributes
  let sites=0
  for(let j=0;j<g.count;j++){
    if(d.getX(j)<0)continue
    sites++
    const v=V().fromBufferAttribute(rest,j),{x,y,z}=v
    assert.ok(V().fromBufferAttribute(n,j).length()>.99)
    if(cut===1&&!(y>1.33&&y<1.438&&z>.025&&z<.148))continue
    if(cut===2&&!(y>1.336&&y<1.43&&z>.237))continue
    if(cut===4)continue
    const base=clearance(v)
    const adjusted=V().fromBufferAttribute(g,j)
    const expected=V().fromArray(cutProfile(cut,x,y,z))
    assert.ok(expected.distanceTo(adjusted)<1e-6)
    if(Number.isFinite(base))samples.push({cut,v,base,adjusted,radial:v.clone().sub(origin).normalize()})
  }
  assert.ok(sites>200)
}
assert.ok(bytes<75000)
const seed=[.00065,.087,1.365,.031,.037,.249,.41,.064,.009,.002]
const ranges=[[.001,.0055],[.06,.116],[1.337,1.396],[.022,.073],[.029,.073],
  [.245,.251],[.46,.975],[.036,.135],[.003,.013],[0,.007]]
function error(gap,base,cut){
  if(cut===1)return 6*Math.max(.0033-gap,0)**2+.051*(gap-base)**2
  const goal=base<.009?base:Math.min(base,.016)
  return (gap-goal)**2+12*Math.max(Math.min(base,.005)-gap,0)**2
}
function score(fit,verify=false){
  let cost=0,n=0
  for(const {cut,v,base,radial,adjusted} of samples){
    if((v.x<0)!==verify)continue
    const q=fit?V().fromArray(cutProfile(cut,v.x,v.y,v.z,fit)):v.clone()
    const gap=verify?(fit?clearance(adjusted):base):base+q.sub(v).dot(radial)
    cost+=error(gap,base,cut)
    n++
  }
  assert.ok(n>120)
  return 1000*Math.sqrt(cost/n)
}
if(process.argv.includes('--optimize')){
 let keep=seed
 for(let round=0;round<100;round++){
   const base=keep,j=round%10,[a,b]=ranges[j]
   for(const sign of [-1,1]){
      const option=base.slice()
      option[j]=Math.max(a,Math.min(b,option[j]+sign*(b-a)*.286*.693**Math.floor(round/10)))
      if(score(option)<score(keep))keep=option
   }
 }
 const best=keep.map(x=>+x.toFixed(6))
 console.log('100 vueltas',JSON.stringify(best),score(seed),score(best))
 assert.deepEqual(best,combFit)
}
const first=score(null,true),final=score(combFit,true)
console.log(samples.length,'raíces · error ponderado en el otro perfil (mm)',first,final)
assert.ok(final<.69*first)

// A fibre should travel along its ribbon without losing its width on
// the way around a temple. Sample 0.37 mm either side in the tangent
// frame. The odd roots in each sequence are outside the optimisation.
function direction(fit,odd=false){
  const epsilon=.00037
  function plane(cut,{x,y,z}){
    if(fit)return strandPlanes(cut,x,y,z,fit)
    const ramp=T.MathUtils.smoothstep(y,1.387,1.49)
    return [T.MathUtils.lerp(y+.11*z-.91*Math.max(0,z)**2,x+.26*z,ramp),0,0]
  }
  let loss=0,angle=0,n=0
  for(let j=odd?1:0;j<locks.length;j+=2){
    const {cut,root,across,tangent}=locks[j]
    const a=plane(cut,root),b=plane(cut,root.clone().addScaledVector(across,epsilon))
    const c=plane(cut,root.clone().addScaledVector(tangent,epsilon))
    for(const i of [0,1]){
      const w=i?a[2]:1-a[2]
      const cross=Math.abs(a[i]-b[i])/epsilon,along=Math.abs(a[i]-c[i])/epsilon
      loss+=w*((1-cross)**2*.6+along*along)
      angle+=w*Math.atan2(along,cross)
    }
    n++
  }
  return {rms:Math.sqrt(loss/n),angle:angle*180/Math.PI/n,n}
}
if(process.argv.includes('--optimize')){
  const limits=[[-.36,.6],[-.4,.5],[-.48,.44],[-5,5],[-4,4],[-.95,.24],[-2,5],[-.5,.6],[-5,5],[-6,6]]
  let fit=[.18,0,0,0,0,-.45,1.7,0,0,0],best=direction(fit).rms
  for(let j=0;j<100;j++){
    const i=j%10,[a,b]=limits[i],base=fit
    for(const d of [-1,1]){
      const opt=base.slice()
      opt[i]=T.MathUtils.clamp(base[i]+d*(b-a)*.25*.67**Math.floor(j/10),a,b)
      const s=direction(opt).rms
      if(s<best){fit=opt;best=s}
    }
  }
  assert.deepEqual(fit.map(x=>+x.toFixed(5)),strandFit)
}
const prev=direction(null,true),now=direction(strandFit,true)
console.log(now.n,'mechones reservados · error angular medio en la raíz (°)',prev.angle,now.angle)
assert.ok(now.n>9700&&now.angle<.48*prev.angle&&now.rms<.41)
