import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {run} from './rasante-flight.mjs'
const dir=process.env.RASANTE_FRAMES||'qa/rasante/guantes/'
const baseline=process.argv.includes('--before')
const file=baseline?dir+'base.html':process.env.RASANTE_BUILD||'Rasante-Offline.html'
const tag=baseline?'A':'B'
fs.mkdirSync(dir,{recursive:true})
const units=JSON.parse(fs.readFileSync('src/rasante/pov.json'))
const spec=JSON.parse(fs.readFileSync('tools/rasante-blender/parts.json'))
for(const [unit,mats] of Object.entries(units)){
 const joints=new Set()
 let tris=0
 for(const [bytes,triangles] of Object.values(mats)){
  const p=Buffer.from(bytes,'base64'),idx=Buffer.from(triangles,'base64')
  assert.equal(p.length%10,0)
  for(let i=0;i<p.length;i+=10){
   joints.add(p[i+9]&7)
   assert(Math.abs(Math.hypot(...[6,7,8].map(j=>p.readInt8(i+j)/127))-1)<.008)
  }
  const point=i=>[0,2,4].map(k=>p.readInt16LE(idx.readUInt16LE(i)*10+k))
  for(let i=0;i<idx.length;i+=6){
   const a=point(i),d=i=>point(i).map((x,j)=>x-a[j])
   const u=d(i+2),v=d(i+4)
   assert(u.some((x,j)=>x*v[(j+1)%3]!==u[(j+1)%3]*v[j]))
   tris++
  }
 }
 assert(tris>0&&tris<=spec.parts[unit].maxTriangles)
 assert.deepEqual([...joints].sort(),unit==='40_hand'?[0,1,2,3,4,5]:[0])
 console.log(unit,tris)
}
const browser=await chromium.launch({channel:'chrome'})
try{
 const p=await browser.newPage({viewport:{width:1920,height:1080}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text().slice(-480))})
 await p.goto(pathToFileURL(file).href+'?qa=1')
 const frames=run('valley').frames
 await p.evaluate(async()=>{__flight.act('ice');await __flight.prepare(false);__flight.act('home')})
 for(const [name,s,width,height,color,gaze] of [
  ['hielo',1652],['nieve',625],['giro',1608],['salida',1745],['picada',1870],['lago',3790],['cascada',2095],
  ['turquesa',1495,1280,720,0x00cec6],['rojo',2270,1280,720,0xff4936],
  ['vertical',1652,390,844],['horizontal',1652,844,390],['ancho',1652,1920,810],
  ['mirada',1652,1280,720,0xf59b08,{x:.66,y:-.42,depth:.25,yaw:.65,pitch:-.37}]
 ]){
  await p.setViewportSize({width:width||1920,height:height||1080})
  const result=await p.evaluate(({f,gaze,color,baseline})=>{
   const {view}=__flight.current
   const old=JSON.stringify(f)
   view.resize(innerWidth<1000?'lite':'high')
   view.suit(color||0xf59b08)
   view.render(f,'pov',false,0,{gaze})
   if(JSON.stringify(f)!==old)throw Error('La cámara modificó el vuelo')
   const wrists=[],sleeves=[]
   const anchor=[]
   view.cam.traverseVisible(obj=>{
    if(obj.name==='30_glove'){
     wrists.push(obj.morphTargetInfluences)
     const hand=obj.parent
     const rot=hand.rotation
     if(!baseline&&(!obj.userData.lod||Math.abs(rot.x)>.45001||Math.abs(rot.y)>.18001||Math.abs(rot.z)>.18001))throw Error('Límite de muñeca')
     const v=hand.position.clone().set(0,0,0).applyMatrix4(hand.matrixWorld).project(view.cam)
     anchor.push([v.x,v.y])
    }
    if(obj.name==='50_sleeve')sleeves.push(obj.material.color.getHex())
   })
   if(wrists.length!==2||!wrists.flat().every(x=>x>=0&&x<=1))throw Error('Posición de las manos')
   if(!baseline&&(sleeves.length!==2||sleeves.some(value=>value!==(color||0xf59b08))))throw Error('Color de manga')
   return {url:document.querySelector('#world').toDataURL('image/jpeg',.97),anchor}
  },{f:frames.find(a=>a.s>=s),gaze,color,baseline})
  assert(result.anchor.flat().every(Number.isFinite))
  console.log(name,result.anchor.flat().map(x=>x.toFixed(2)).join(' '))
  fs.writeFileSync(dir+tag+'-'+name+'.jpg',Buffer.from(result.url.split(',')[1],'base64'))
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
