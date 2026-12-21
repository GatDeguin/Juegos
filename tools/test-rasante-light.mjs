import fs from 'node:fs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {run} from './rasante-flight.mjs'

const out='qa/rasante/rsi4/'
fs.mkdirSync(out,{recursive:true})
const previous=process.argv.includes('--before')
const name=previous?'A':'B'
const errors=[]
const b=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
 const p=await b.newPage({viewport:{width:1280,height:720}})
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(-800));console.log(errors.at(-1))}})
 await p.goto(pathToFileURL(previous?out+'base.html':'Rasante-Offline.html').href+'?qa=1')
 await p.evaluate(async()=>{__flight.act('ice');await __flight.prepare(false);__flight.act('home')})
 const ice=run('ice'),valley=run('valley')
 for(const [s,mode] of [[1400,'pov'],[1605,'chase'],[1652,'chase'],[1652,'pov'],[1675,'pov'],[1900,'chase'],[1940,'pov'],[2130,'pov'],[3182,'chase'],[3500,'pov'],[535,'chase']]){
  const f=(s>=1360&&s<2140?ice:valley).frames.find(v=>v.s>=s)
  const shot=await p.evaluate(({f,mode})=>{
   const view=__flight.current.view,canvas=document.querySelector('#world')
   const before=JSON.stringify(f)
   view.resize('high');view.render(f,mode)
   if(JSON.stringify(f)!==before)throw Error('El render cambió la simulación')
   const result=canvas.toDataURL('image/jpeg',.94)
   const mini=document.createElement('canvas');mini.width=360;mini.height=203
   const ctx=mini.getContext('2d');ctx.drawImage(canvas,0,0,360,203)
   const data=ctx.getImageData(0,0,360,203).data
   let white=0,dark=0
   for(let i=0;i<data.length;i+=4){
    if(Math.min(data[i],data[i+1],data[i+2])>=250)white++
    if(Math.max(data[i],data[i+1],data[i+2])<8)dark++
   }
   return {result,white,dark,fov:view.cam.fov}
  },{f,mode})
  fs.writeFileSync(out+name+'-'+s+'-'+mode+'.jpg',Buffer.from(shot.result.split(',')[1],'base64'))
  console.log(s,mode,'FOV',shot.fov.toFixed(1),'blanco',shot.white,'negro',shot.dark)
  assert(shot.white<1100&&shot.dark<2500)
 }
 if(!previous){
  const f=ice.frames.find(v=>v.s>=1605)
  const camera=(stable=false)=>p.evaluate(({f,stable})=>{
   const {view}=__flight.current
   const lens=speed=>{
    view.render({...f,speed},'chase',stable)
    return view.cam.fov
   }
   const slow=lens(38),fast=lens(62)
   return {delta:fast-slow,tilt:view.cam.rotation.z}
  },{f,stable})
  const active=await camera(),fixed=await camera(true)
  await p.emulateMedia({reducedMotion:'reduce'})
  const reduced=await camera()
  assert(active.delta>fixed.delta+4&&Math.abs(active.tilt)>.025)
  assert.deepEqual(reduced,fixed)
  assert.equal(fixed.tilt,0)
  console.log('Óptica normal y reducida',active,reduced)
 }
 assert.deepEqual(errors,[])
}finally{await b.close()}
