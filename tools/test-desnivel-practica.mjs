import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs'
import {blocks} from '../src/desnivel/race.mjs'
const dest='qa/desnivel/practica/'
fs.mkdirSync(dest,{recursive:true})
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[]
try{
 const page=await browser.newPage({viewport:{width:1280,height:720},acceptDownloads:true})
 page.on('pageerror',e=>errors.push(e.message))
 page.setDefaultTimeout(12000)
 const click=id=>page.click('#'+id)
 const shot=name=>page.screenshot({path:dest+name+'.jpg',quality:90})
 await page.context().setOffline(true)
 await page.addInitScript(()=>{
   const capture=HTMLCanvasElement.prototype.captureStream
   window.captured=[]
   HTMLCanvasElement.prototype.captureStream=function(...args){
     const stream=capture.apply(this,args)
     captured.push({id:this.id,stream})
     return stream
   }
 })
 await page.goto(pathToFileURL('Desnivel-Offline.html').href+'#qa')
 await page.evaluate(()=>localStorage.setItem('desnivel.praga',JSON.stringify({time:81,splits:[23,50]})))
 await page.reload()
 await click('keyboard')
 await shot('map')
 await click('start')
 await page.evaluate(obstacles=>__dh.simulate(r=>{
   const next=obstacles.find(([s])=>s>=r.s-1.25&&s<r.s+20)
   const goal=next?(next[1]<0?1:-1)*1.9:0
   return {turn:Math.max(-1,Math.min(1,(goal-r.x)*.66)),go:1,brake:0,jump:r.s>733&&r.s<740}
 },1280),blocks)
 const record=await page.evaluate(()=>__dh.record)
 assert.ok(record.time<81)
 assert.equal(await page.locator('.sectors small').count(),3)
 const values=await page.locator('.sectors b').allTextContents()
 const times=values.map(t=>+t.substring(0,2)*60+Number(t.slice(3)))
 assert.ok(Math.abs(times.reduce((sum,v)=>sum+v,0)-record.time)<.0031)
 for(const [width,height] of [[1280,720],[390,844]]){
   await page.setViewportSize({width,height})
   await shot('results-'+width)
   const results=await page.locator('.sectors').boundingBox(),nav=await page.locator('.base').boundingBox()
   assert.ok(results.y+results.height<nav.y&&results.x+results.width<=width)
 }
 await click('home');await click('keyboard')
 await shot('map-mobile')
 await click('chase');await click('practice')
 assert.equal(await page.evaluate(()=>__dh.r.s),698)
 await page.evaluate(()=>__dh.simulate(r=>({turn:Math.max(-1,Math.min(1,(-3-r.x)*.66)),go:1,brake:0,jump:false}),794))
 assert.equal(await page.evaluate(()=>__dh.r.best),0)
 await shot('bridge')
 await click('restart')
 await page.keyboard.press('c')
 assert.equal(await page.evaluate(()=>__dh.view),'pov')
 await page.evaluate(()=>__dh.simulate(r=>({turn:0,go:1,brake:0,jump:r.s>733&&r.s<734}),794))
 assert.ok(await page.evaluate(()=>__dh.r.best>14&&__dh.r.falls===0&&__dh.page==='result'))
 assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('desnivel.praga'))),record)
 assert.equal(await page.locator('.sectors').count(),0)
 await click('replay')
 await shot('replay-mobile')
 await page.setViewportSize({width:1280,height:720})
 await shot('replay')
 const downloads=[]
 page.on('download',file=>downloads.push(file))
 async function save(id){
   const [file]=await Promise.all([page.waitForEvent('download',{timeout:17500}),click(id)])
   const name=dest+file.suggestedFilename()
   await file.saveAs(name)
   assert.ok(fs.statSync(name).size>50000)
   return name
 }
 const photo=await save('photo')
 assert.match(photo,/\.png$/)
 const png=fs.readFileSync(photo)
 assert.equal(png.readUInt32BE(16),1280)
 assert.equal(png.readUInt32BE(20),720)
 const position=await page.locator('#scrub').inputValue()
 await click('clip')
 assert.ok(await page.locator('#swap').isDisabled())
 await page.keyboard.press('Escape')
 assert.equal(await page.locator('#scrub').inputValue(),position)
 await click('clip')
 await page.setViewportSize({width:720,height:1280})
 await page.waitForSelector('#swap:enabled')
 await page.setViewportSize({width:1280,height:720})
 await page.waitForTimeout(350)
 assert.equal(downloads.length,1)
 await page.evaluate(()=>{
   window.angles=[]
   new MutationObserver(()=>angles.push(document.querySelector('#swap').textContent))
     .observe(document.querySelector('#swap'),{childList:true})
 })
 const file=await save('clip')
 assert.equal(downloads.length,2)
 assert.ok(await page.evaluate(()=>captured.length===3&&captured.every(({id,stream})=>
   id==='world'&&!stream.active&&stream.getAudioTracks().length===0)))
 assert.deepEqual(await page.evaluate(()=>angles.slice(0,3)),['POV','3.ª persona','Lateral'])
 assert.ok(await page.locator('#swap').isEnabled())
 const video=await browser.newPage()
 await video.goto(pathToFileURL(file).href)
 const meta=await video.evaluate(async()=>{
   const v=document.querySelector('video')
   if(!v.readyState)await new Promise((resolve,reject)=>{v.onloadedmetadata=resolve;v.onerror=reject})
   v.muted=true
   await v.play()
   return {w:v.videoWidth,h:v.videoHeight,d:v.duration,audio:v.webkitAudioDecodedByteCount}
 })
 console.log(file,meta)
 assert.ok(meta.w===1280&&meta.h===720&&meta.d>7.4&&meta.d<8.65)
 assert.deepEqual(errors,[])
 console.log('Práctica, parciales, récord y repetición OK')
}finally{await browser.close()}
