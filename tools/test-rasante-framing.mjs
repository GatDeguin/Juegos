// Compare the same chase frames both with and without drawing
// the rival. Count changed pixels inside the projected bounding box, not the HUD.
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import {run,controls} from './rasante-flight.mjs'
import {ghosts,atTime} from '../src/rasante/ghost.mjs'
import assert from 'node:assert/strict'
const baseline=process.argv.includes('--before')
const folder='qa/rasante/rsi3/'
fs.mkdirSync(folder,{recursive:true})
const b=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
 const p=await b.newPage({viewport:{width:1280,height:720}})
 await p.goto(pathToFileURL('Rasante-Offline.html').href+'?qa=1')
 await p.evaluate(async()=>{__flight.act('ice');await __flight.prepare(false);__flight.act('home')})
 const samples=[]
 for(const outside of [false,true]){
  const {frames}=run('ice',outside,(s,o)=>({...controls(s,o),dive:0}))
  const fast=run('ice',outside,(s,o)=>({...controls(s,o),dive:+(s>1375&&s<1495)}))
  const flights=ghosts(null)
  flights.save(fast.f,fast.frames)
  for(const s of [1580,1595,1605,1615,1652,1730,1750,1900]){
   const f=frames.find(v=>v.s>=s),ghost=atTime(flights.get('ice'),f.t)
   const result=await p.evaluate(({f,ghost,centered,compare})=>{
    const {view}=__flight.current,canvas=document.querySelector('#world')
    const c=document.createElement('canvas');c.width=1280;c.height=720
    const ctx=c.getContext('2d',{willReadFrequently:true})
    function shot(hideRival){
     view.render(f,'chase',false,0,{ghost,hideRival,centered})
     const center=view.cam.position.clone().set(ghost.x,ghost.y,-ghost.s).project(view.cam)
     ctx.drawImage(canvas,0,0)
     return ctx.getImageData(Math.round((1+center.x)*640)-85,Math.round((1-center.y)*360)-85,170,170).data
    }
    const data=shot(false),url=canvas.toDataURL('image/jpeg',.94),base=shot(true)
    let count=0
    for(let i=0;i<data.length;i+=4)if(Math.abs(data[i]-base[i])+Math.abs(data[i+1]-base[i+1])+Math.abs(data[i+2]-base[i+2])>38)count++
    if(compare)view.render(f,'pov',false,0,{ghost})
    return {count,url,pov:compare?canvas.toDataURL('image/jpeg',.94):null}
   },{f,ghost,centered:baseline,compare:!baseline&&!outside&&s===1605})
   if(result.pov)fs.writeFileSync(folder+'casco-1605.jpg',Buffer.from(result.pov.split(',')[1],'base64'))
   samples.push(result.count)
   if([1595,1605,1750,1900].includes(s))fs.writeFileSync(folder+(baseline?'A':'B')+(outside?'-ext-':'-arc-')+s+'.jpg',Buffer.from(result.url.split(',')[1],'base64'))
  }
 }
 console.log(samples)
 if(!baseline)for(const i of [0,1,2,3,8,9,10,11])assert(samples[i]>500,'Rival oculto en la curva '+i)
}finally{await b.close()}
