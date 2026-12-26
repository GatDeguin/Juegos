import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import * as T from 'three'
import {run} from './brava-cases.mjs'
import {spray} from '../src/brava/spray.js'
import {rider} from '../src/brava/rider.js'
import {shape,wallAt,dt} from '../src/brava/surf.mjs'
import {lipPoint,reef} from '../src/brava/break.mjs'

const median=v=>v.sort((a,b)=>a-b)[Math.floor(v.length/2)]
const normal=run('grab')
const rig=new T.Group(),pose=rider(rig)
const cloud=new T.Group(),draw=spray(cloud,null)
// The lip particles now move in a vertex shader. Capture its actual
// world positions with identity view/projection and transform feedback.
// Read the same final 1,500 seeds even when the number of rail drops varies.
const drops=cloud.getObjectByName('BRAVA · Espuma de impacto')
const base64=data=>Buffer.from(data.buffer,data.byteOffset,data.byteLength).toString('base64')
const frames=[120,121,122,923,121].map(t=>{
 draw(normal[t],false,{height:720})
 const {launchStrip,distanceAtBirth,frame,travel}=drops.material.uniforms
 const {data,width,height}=launchStrip.value.image
 return {frame:frame.value,travel:travel.value,distances:[...distanceAtBirth.value],strip:base64(data),width,height}
})
const browser=await chromium.launch({channel:'chrome'})
let paths
try{
 const page=await browser.newPage({offline:true})
 const seeds=drops.geometry.getAttribute('position').data
 paths=await page.evaluate(({vertex,frames,encoded,count})=>{
   const gl=document.createElement('canvas').getContext('webgl2')
   const program=gl.createProgram()
   const add=(type,src)=>{
     const sh=gl.createShader(type)
     gl.shaderSource(sh,src);gl.compileShader(sh)
     if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
     gl.attachShader(program,sh)
   }
   add(gl.VERTEX_SHADER,`#version 300 es
   precision highp float;
   precision highp int;
   precision highp sampler2D;
   #define attribute in
   #define varying out
   uniform mat4 projectionMatrix,modelViewMatrix;
   uniform vec3 cameraPosition;
   in vec3 position;
   `+vertex)
   add(gl.FRAGMENT_SHADER,'#version 300 es\nprecision highp float;out vec4 c;void main(){c=vec4(1.);}')
   gl.transformFeedbackVaryings(program,['gl_Position'],gl.INTERLEAVED_ATTRIBS)
   gl.linkProgram(program)
   if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
   gl.useProgram(program)
   const location=k=>gl.getUniformLocation(program,k)
   for(const name of ['projectionMatrix','modelViewMatrix']){
     gl.uniformMatrix4fv(location(name),false,[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1])
   }
   const decode=s=>new Float32Array(Uint8Array.from(atob(s),x=>x.charCodeAt(0)).buffer)
   gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
   gl.bufferData(gl.ARRAY_BUFFER,decode(encoded),gl.STATIC_DRAW)
   for(const [name,n,off] of [['position',3,0],['style',2,12]]){
     const i=gl.getAttribLocation(program,name)
     gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,20,off)
   }
   gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
   const target=gl.TRANSFORM_FEEDBACK_BUFFER
   gl.bindBufferBase(target,0,gl.createBuffer())
   const p=new Float32Array(4*1500)
   gl.bufferData(target,p.byteLength,gl.DYNAMIC_READ)
   gl.enable(gl.RASTERIZER_DISCARD)
   return frames.map(({frame,travel,distances,strip,width,height})=>{
     gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,width,height,0,gl.RGBA,gl.FLOAT,decode(strip))
     gl.uniform1f(location('frame'),frame);gl.uniform1f(location('travel'),travel)
     gl.uniform1fv(location('distanceAtBirth[0]'),distances)
     gl.beginTransformFeedback(gl.POINTS)
     gl.drawArrays(gl.POINTS,count-1500,1500)
     gl.endTransformFeedback()
     gl.getBufferSubData(target,0,p)
     const error=gl.getError()
     if(error)throw Error('Transform feedback '+error)
     return {y:[...p.filter((_,i)=>i%4===1)],z:[...p.filter((_,i)=>i%4===2)]}
   })
 },{vertex:drops.material.vertexShader,frames,encoded:base64(seeds.array),count:seeds.count})
}finally{await browser.close()}
const [{z:v0,y:before},{z:v1,y:at},{y:after},,{y:replayed}]=paths
const advection=median(v1.map((z,i)=>(z-v0[i])/(normal[121].d-normal[120].d)))
// A cohort sharing an emission event has constant vertical acceleration,
// independent of the camera and of subsequent motion of the lip.
const falling=at.filter((y,i)=>Math.abs((after[i]-2*y+before[i])/(dt*dt)+9.81)<.01).length
assert.ok(falling>1200,'La niebla quedó adherida a la cresta')
assert.deepEqual(replayed,at,'El rocío cambió al buscar en la repetición')
const profile=[]
for(let z=-3;z<=-1;z+=.04){
 const s=normal[540]
 profile.push(lipPoint(reef(s.t,z,s.d-z,shape(s.t,z)),s.d-z,s.t))
}
const roughness=median(profile.slice(2).map(([x,y],i)=>Math.hypot(x-2*profile[i+1][0]+profile[i][0],y-2*profile[i+1][1]+profile[i][1])))
const readings={advection,roughness,falling}
const palm=rig.getObjectByName('touch')
const pads=palm.children.filter(c=>c.isGroup).map(root=>root.getObjectByName('pad'))
assert.equal(pads.length,4)
const world=new T.Vector3()
for(const hand of [palm,rig.getObjectByName('lead')]){
 let nails=0
 hand.traverse(o=>{if(o.name==='nail')nails++})
 assert.equal(nails,5)
 const skin=hand.children.find(c=>c.isSkinnedMesh)
 const {skinIndex,skinWeight}=skin.geometry.attributes
 for(let i=0;i<skinWeight.count;i++){
   let sum=0
   for(let j=0;j<4;j++){
     sum+=skinWeight.getComponent(i,j)
     assert.ok(skinIndex.getComponent(i,j)<skin.skeleton.bones.length)
   }
   assert.ok(Math.abs(sum-1)<.00001)
 }
}
let clearance=Infinity,contacts=0,worst=0,nearest=-Infinity
for(const mode of ['grab','dificil','reserva']){
 let prev,velocity
 const accel=[],stationary=[]
 for(const s of mode==='grab'?normal:run(mode)){
   const face=pose(s,false,0)
   if(s.touch){
     const {x,y,z}=palm.position
     clearance=Math.min(clearance,wallAt(shape(s.t,z),y)-x)
     const pressure=pads.map(p=>{
       p.getWorldPosition(world)
       return wallAt(shape(s.t,world.z),world.y)-world.x-.008
     }).sort((a,b)=>a-b)
     worst=Math.min(worst,pressure[0])
     nearest=Math.max(nearest,pressure[0])
     contacts++
   }
   if(prev){
     const delta=face.clone().sub(prev)
     if(velocity)accel.push(delta.distanceTo(velocity))
     if(s.t>1&&s.t<5)stationary.push(delta.length())
     velocity=delta
   }
   prev=face
 }
 accel.sort((a,b)=>a-b)
 readings[mode]={p95:accel[Math.floor(accel.length*.95)],peak:accel.at(-1),idle:median(stationary)}
}
console.log({...readings,contacts,clearance,worst,nearest})
assert.ok(worst>-.005&&nearest<.003,'El roce debe ocurrir con las yemas')
assert.ok(contacts>650&&clearance>.045,'La palma debe quedar afuera de la pared')
for(const mode of ['grab','dificil','reserva']){
 const {p95,peak,idle}=readings[mode]
 assert.ok(p95<.005&&peak<.05,'La cabeza sigue los golpes de la tabla')
 assert.ok(idle<.004&&idle>.0004,'La postura debe absorber el oleaje sin quedarse congelada')
}
assert.ok(advection>.7&&advection<1.2,'El rocío debe quedar atrás en el mar')
assert.ok(roughness>.0015&&roughness<.035,'El borde de la cortina debe romperse sin picos')
