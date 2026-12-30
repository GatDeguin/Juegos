import {chromium} from 'playwright'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {run} from './rasante-flight.mjs'

// Catch collapsed faces at the actual export precision, after quantization.
const units=JSON.parse(fs.readFileSync('src/rasante/equipment.json'))
for(const [key,materials] of Object.entries(units)){
 let count=0
 for(const [points,triangles] of Object.values(materials)){
  const data=Buffer.from(points,'base64'),faces=Buffer.from(triangles,'base64')
  const read=i=>[0,2,4].map(j=>data.readInt16LE(faces.readUInt16LE(i)*10+j))
  for(let i=0;i<faces.length;i+=6){
   const a=read(i),u=read(i+2).map((x,j)=>x-a[j]),v=read(i+4).map((x,j)=>x-a[j])
   assert(u.some((x,j)=>x*v[(j+1)%3]!==v[j]*u[(j+1)%3]),key+' tiene una cara sin área')
   count++
  }
 }
 assert(count>0&&count<=4800)
 console.log(key,count,'triángulos')
}
const dir=process.env.RASANTE_FRAMES||'qa/rasante/rsi7/'
fs.mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
 const p=await browser.newPage({viewport:{width:960,height:540}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,640))})
 await p.goto(pathToFileURL('Rasante-Offline.html').href+'?qa=1')
 const f=run('valley').frames.find(a=>a.s>=1652)
 const jpg=await p.evaluate(async f=>{
  __flight.act('ice');await __flight.prepare(false);__flight.act('home')
  const {view}=__flight.current
  const input=JSON.stringify(f)
  const canvas=document.querySelector('#world')
  const sheet=document.createElement('canvas')
  sheet.width=1152;sheet.height=864
  const ctx=sheet.getContext('2d')
  function pose(tuck,mode){
   view.render({...f,tuck},mode)
   const hands=[]
   view.cam.parent.traverseVisible(o=>{if(o.name==='30_glove')hands.push(o.morphTargetInfluences.slice())})
   if(hands.length!==2||!hands.flat().every(Number.isFinite))throw Error('Postura de manos')
   return hands
  }
  for(const tuck of [0,1]){
   const hands=pose(tuck,'chase')
   if(JSON.stringify(hands)!==JSON.stringify(pose(tuck,'pov')))throw Error('Cambió el agarre al pulsar C')
   if(Math.abs(hands[0][0]-pose(1-tuck,'pov')[0][0])<.2)throw Error('Dedos sin movimiento')
  }
  for(let i=0;i<48;i++){
   const orbit={angle:i*Math.PI/24,lift:.31+.36*Math.cos(i*Math.PI/24),radius:1.93}
   view.render(f,'orbit',false,0,{orbit})
   if(!view.cam.matrixWorld.elements.every(Number.isFinite)||JSON.stringify(f)!==input)throw Error('Órbita inválida')
   if(i%4===0)ctx.drawImage(canvas,(i/4%3)*384,Math.floor(i/12)*216,384,216)
  }
  return sheet.toDataURL('image/jpeg',.95)
 },f)
 fs.writeFileSync(dir+'equipo.jpg',Buffer.from(jpg.split(',')[1],'base64'))
 assert.deepEqual(errors,[])
 console.log('Equipo · agarre en ambas cámaras y órbita completa de 48 vistas OK')
}finally{await browser.close()}
