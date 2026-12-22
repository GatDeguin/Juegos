// Camera continuity and exposure probes on lines not used for the contact sheet.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import {run} from './rasante-flight.mjs'

const out=process.env.RASANTE_FRAMES||'qa/rasante/rsi6/'
fs.mkdirSync(out,{recursive:true})
const shots=[]
for(const outside of [true,false]){
 const {f,frames}=run('valley',outside)
 assert(f.done&&!f.crashes)
 for(const s of [524,1146,1594,1638,1672,1721,1845,1931,2052,2177,3144,3799]){
  const i=frames.findIndex(x=>x.s>=s)
  shots.push({a:frames[i],b:frames[i+2],s,outside})
 }
}
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
 const page=await browser.newPage({viewport:{width:1280,height:720}})
 const faults=[]
 page.on('pageerror',e=>faults.push(e.message))
 page.on('console',m=>{if(m.type()==='error')faults.push(m.text().slice(-400))})
 await page.goto(pathToFileURL('Rasante-Offline.html').href+'?qa=1')
 await page.evaluate(async()=>{__flight.act('ice');await __flight.prepare(false);__flight.act('home')})
 const result=await page.evaluate(list=>{
  const {view}=__flight.current,canvas=document.querySelector('#world')
  const c=document.createElement('canvas')
  c.width=360;c.height=203
  const ctx=c.getContext('2d',{willReadFrequently:true})
  function sample(f,mode){
   view.render(f,mode)
   const axis=view.cam.position.clone().set(620,f.y+1200,-9000).project(view.cam)
   ctx.drawImage(canvas,0,0,c.width,c.height)
   const pixels=ctx.getImageData(0,0,c.width,c.height).data
   let light=0,clip=0,black=0
   for(let i=0;i<pixels.length;i+=4){
    const l=.2126*pixels[i]+.7152*pixels[i+1]+.0722*pixels[i+2]
    light+=l
    if(l>250)clip++
    if(l<5)black++
   }
   const n=pixels.length/4
   return {pixels,axis,light:light/n,clip:clip/n,black:black/n}
  }
  function error(a,b){
   let sum=0
   for(let i=0;i<a.length;i++)sum+=Math.abs(a[i]-b[i])
   return sum/a.length
  }
  const data=[]
  for(const {s,a,b,outside} of list){
   const before=JSON.stringify(a),shot=sample(a,'chase')
   const next=sample(b,'chase'),helmet=sample(a,'pov')
   if(s===1672||s===1931){
    view.resize('lite')
    const low=sample(b,'pov')
    if(low.light<12||low.clip>.05)throw Error('Exposición en calidad baja')
    view.resize('high')
   }
   const replay=sample(a,'chase')
   const drift=Math.hypot(shot.axis.x-helmet.axis.x,shot.axis.y-helmet.axis.y)
   if(before!==JSON.stringify(a))throw Error('Se modificó la postura')
   data.push({s,outside,drift,repeat:error(shot.pixels,replay.pixels),step:error(shot.pixels,next.pixels),
    clip:Math.max(shot.clip,helmet.clip),black:Math.max(shot.black,helmet.black),
    light:Math.abs(shot.light-next.light)})
  }
  return data
 },shots)
 fs.writeFileSync(out+'optics.json',JSON.stringify(result,null,2))
 assert.deepEqual(faults,[])
 // The two cameras must agree on the vanishing point. Replaying a frame
 // must not borrow pixels from an unrelated view, even after a resize.
 for(const metric of ['drift','repeat','step','light','clip','black']){
  const worst=Math.max(...result.map(s=>s[metric]))
  console.log(metric,worst)
  const limit={drift:.004,repeat:.65,step:46,light:12,clip:.035,black:.052}[metric]
  assert(worst<limit,JSON.stringify(result.find(s=>s[metric]===worst)))
 }
 console.log('Óptica verificada en',result.length,'puntos de las dos rutas')
}finally{await browser.close()}
