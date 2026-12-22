// node tools/test-brava-caida.mjs [evidence dir] [URL or path to BRAVA]
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import * as T from 'three'
import {drive} from './brava-cases.mjs'
import {create,step,floor} from '../src/brava/surf.mjs'
import {rider} from '../src/brava/rider.js'
import {wipeout,fallTicks} from '../src/brava/wipeout.mjs'
import {leashLength} from '../src/brava/leash.js'

const dir=process.argv[2]||'qa/brava/caida'
const source=process.argv[3]||'docs/Brava.html'
const online=source.startsWith('https://')
const url=(online?source:pathToFileURL(source).href)+'#qa'
mkdirSync(dir,{recursive:true})
const paths={lip:'Te alcanzó el labio',escape:'Perdiste la ola',air:'Recepción dura',wall:'Te alcanzó el labio'}
function steering(s,path,drive){
 if(path==='lip')return {}
 if(path==='air')return {...drive(s),...(s.air?{low:0}:{})}
 return {turn:path==='escape'?-1:1}
}
const scene=new T.Group(),render=rider(scene)
const deck=scene.getObjectByName('deck')
const athlete=scene.getObjectByName('athlete')
const cord=scene.getObjectByName('leash').userData.path
const report={}
for(const [path,reason] of Object.entries(paths)){
 const s=create()
 while(!s.failed&&!s.done)step(s,steering(s,path,drive))
 assert.equal(s.failed,reason)
 const frames=[Object.freeze({...s})]
 const tape=wipeout(frames)
 assert.equal(frames.length,1)
 assert.equal(tape.length,1+fallTicks)
 let stretched=0,depth=0,detached=0,entry=0,advance=0
 let last
 const pose={}
 for(const frame of tape.slice(1)){
   render(frame,false,0,null,pose)
   scene.updateMatrixWorld(true)
   const {head}=pose.fall
   if(last)advance=Math.max(advance,head.distanceTo(last))
   last=head
   const water=floor(head.x)-head.y
   if(water>0&&!entry)entry=frame.age
   depth=Math.max(depth,water)
   let length=0
   for(let j=1;j<cord.length;j++)length+=cord[j].distanceTo(cord[j-1])
   stretched=Math.max(stretched,Math.abs(length-leashLength))
   assert.ok(cord.at(-1).distanceTo(deck.localToWorld(new T.Vector3(.07,.087,.94)))<.0001)
   for(const leg of athlete.userData.stance){
     const ankle=athlete.localToWorld(leg.ankle.clone())
     assert.ok(ankle.distanceTo(leg.foot.localToWorld(new T.Vector3(0,.067,.049)))<.0001)
     detached=Math.max(detached,ankle.distanceTo(deck.position))
     for(let i=0;i<=20;i++){
       const joint=leg.ankle.clone().lerp(leg.knee,i/20)
       const p=deck.worldToLocal(athlete.localToWorld(joint))
       if(Math.abs(p.z)<.84&&Math.abs(p.x)<.28)assert.ok(Math.abs(p.y)>.075,'La espinilla cruza la tabla')
     }
   }
   assert.equal(frame.score,s.score)
   assert.equal(frame.tick,s.tick+Math.round(60*frame.age))
 }
 assert.ok(entry>.24&&entry<.78&&depth>.5&&detached>1&&advance<.18&&stretched<.002,
   JSON.stringify({path,entry,depth,detached,advance,stretched}))
 // Scrubbing and changing perspective must restore the planted feet.
 render(tape[10],true,0,null,pose)
 render(s,false,0,null,pose)
 assert.equal(pose.fall,null)
 assert.ok(scene.getObjectByName('rear-foot').position.distanceTo(new T.Vector3(-.023,.067,.52))<1e-6)
 report[path]={reason,entry,depth,detached,advance,stretched}
 console.log(path,reason,entry.toFixed(2),depth.toFixed(2))
}
const browser=await chromium.launch({channel:'chrome'})
try{
 const errors=[]
 for(const [path,width,height,profile] of [['lip',1280,720,'high'],['escape',390,844,'eco'],['air',1280,720,'high']]){
   const page=await browser.newPage({viewport:{width,height},offline:!online,permissions:[]})
   page.on('pageerror',e=>errors.push(e.message))
   page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-420))})
   await page.addInitScript(profile=>{
     localStorage.setItem('brava.quality',JSON.stringify(profile))
     localStorage.setItem('brava.reduce',JSON.stringify(profile==='eco'))
     localStorage.setItem('brava.pov',JSON.stringify(profile==='eco'))
   },profile)
   await page.goto(url)
   await page.click('#keyboard')
   const info=await page.evaluate(([path,steer,drive])=>{
     const input=eval('('+steer+')'),sample=eval('('+drive+')')
     document.querySelector('#start').click()
     while(brava.mode==='ride')brava.advance(input(brava.state,path,sample))
     return {tick:brava.state.tick,mode:brava.mode,length:brava.film.length,pov:brava.pov,score:brava.state.score}
   },[path,String(steering),String(drive)])
   assert.equal(info.mode,'spill')
   assert.equal(info.length,info.tick+1+fallTicks)
   await page.keyboard.press('c')
   assert.equal(await page.evaluate(()=>brava.pov),!info.pov)
   if(path==='escape')await page.click('#skip')
   await page.waitForSelector('#again',{timeout:14000})
   assert.equal(await page.innerText('h2').then(x=>x.toLowerCase()),paths[path].toLowerCase())
   await page.screenshot({path:dir+'/'+path+'-menu.jpg',quality:93})
   await page.click('#again')
   await page.click('#play')
   await page.click('#rate')
   assert.equal(await page.innerText('#rate'),'0,5×')
   const seek=async n=>page.evaluate(n=>{
     const seek=document.querySelector('#seek')
     seek.value=brava.state.tick+n;seek.dispatchEvent(new Event('input',{bubbles:true}))
     const gl=document.querySelector('canvas').getContext('webgl2')
     if(gl.getError())throw Error('WebGL durante la caída')
     return gl.canvas.toDataURL('image/jpeg',.95).split(',')[1]
   },n)
   const first=await seek(22)
   for(const [n,tag] of [[22,'salida'],[38,'impacto'],[80,'inmersion'],[120,'ascenso']]){
     for(const view of ['persona','pov']){
       if((await page.innerText('#swap')).includes('POV')!==(view==='pov'))await page.click('#swap')
       const picture=await seek(n)
       assert.ok(picture.length>8000)
       writeFileSync(dir+'/'+path+'-'+tag+'-'+view+'.jpg',Buffer.from(picture,'base64'))
     }
   }
   if((await page.innerText('#swap')).includes('POV')===info.pov)await page.click('#swap')
   const repeat=await seek(22)
   // Allow rounding at multisampled edges. Compare decoded pixels, not
   // compressed bytes, after returning from the other side of the surface.
   report[path].seekError=first===repeat?0:await page.evaluate(async files=>{
     const [a,b]=await Promise.all(files.map(async file=>{
       const img=new Image()
       img.src='data:image/jpeg;base64,'+file
       await img.decode()
       const canvas=new OffscreenCanvas(img.width,img.height)
       const ctx=canvas.getContext('2d')
       ctx.drawImage(img,0,0)
       return ctx.getImageData(0,0,img.width,img.height).data
     }))
     let sum=0
     for(let i=0;i<a.length;i++)sum+=Math.abs(a[i]-b[i])
     return sum*4/(3*a.length)
   },[first,repeat])
   assert.ok(report[path].seekError<.1,'La cámara dejó restos de otro instante')
   await page.keyboard.press('Escape')
   await page.waitForSelector('#retry')
   assert.deepEqual(await page.evaluate(()=>[brava.state.tick,brava.state.score,brava.history.length,localStorage.getItem('brava.best')]),[info.tick,info.score,info.tick+1,null])
   await page.click('#retry')
   assert.ok(await page.evaluate(()=>brava.mode==='ride'&&!brava.state.failed&&brava.state.tick<brava.film.length&&brava.film===brava.history))
   await page.close()
   console.log(path,profile,width,'repetición, cámaras y reintento OK')
 }
 assert.deepEqual(errors,[])
 writeFileSync(dir+'/pruebas.json',JSON.stringify({report,errors},null,2))
}finally{await browser.close()}
