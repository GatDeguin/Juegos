// Render both library previews from exactly the same input and flight tick.
import {chromium} from 'playwright'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {run} from './rasante-flight.mjs'

const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
 const width=912,height=756
 const p=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-400))})
 await p.goto(pathToFileURL('docs/Rasante.html').href+'?qa=1')
 await p.evaluate(async()=>{__flight.act('valley');await __flight.prepare(false);__flight.act('home')})
 const f=run('valley').frames.find(frame=>frame.s>=1650)
 const shots=[]
 for(const mode of ['chase','pov']){
  const image=await p.evaluate(({f,mode})=>{
   const {view}=__flight.current
   view.resize('high')
   view.render(f,mode)
   const c=document.querySelector('#world')
   return {url:c.toDataURL('image/webp',.91),w:c.width,h:c.height}
  },{f,mode})
  assert.equal(image.w,width)
  assert.equal(image.h,height)
  assert(image.url.startsWith('data:image/webp;base64,'))
  const data=Buffer.from(image.url.split(',')[1],'base64')
  assert(data.length>20000)
  shots.push(data)
 }
 assert.deepEqual(errors,[])
 assert(!shots[0].equals(shots[1]))
 for(const [i,key] of ['arco','pov'].entries()){
  fs.writeFileSync('docs/rasante-'+key+'.webp',shots[i])
  console.log(key,shots[i].length,'bytes',f.s.toFixed(2),'m')
 }
}finally{await browser.close()}
