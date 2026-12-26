import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {createRace,surface} from '../src/desnivel/race.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'

const browser=await chromium.launch({channel:'chrome'})
const dir='qa/desnivel/rayos/'
fs.mkdirSync(dir,{recursive:true})
const errors=[]
const scenes=[
  ['calle',67,'pov',0],['plaza',521,'chase',-2.1],['boveda',945,'pov',-1.6],
  ['arcos',922,'chase',0],['balcon',395,'pov',1.25],['bronce',1099.1,'pov',4.56],
  ['meta',1240,'chase',0]
]
try{
 const p=await browser.newPage({viewport:{width:1280,height:720}})
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error'||/GL_INVALID|INVALID_OPERATION|GL_OUT_OF_MEMORY/.test(m.text()))errors.push(m.text())})
 await p.context().setOffline(true)
 await p.goto(pathToFileURL(process.argv[2]||'docs/Desnivel.html').href+'#qa')
 const click=id=>p.locator('#'+id).evaluate(el=>el.click())
 await click('keyboard')
 const shots=async name=>p.screenshot({path:dir+name+'.jpg',quality:92})
 await shots('mapa')
 const enabled=async()=>p.locator('#rays').getAttribute('aria-pressed')
 assert.equal(await enabled(),'true')
 await click('quality')
 assert.equal(await enabled(),'false')
 assert.ok(await p.isDisabled('#rays'))
 await click('quality')
 await click('rays')
 assert.equal(await enabled(),'false')
 await click('start')
 await p.evaluate(()=>{window.requestAnimationFrame=()=>0})
 await p.waitForTimeout(550)
 const measure=async(on,repeat=false)=>{
   const times=[]
   for(const [name,s,mode,x] of scenes){
     const frame=await p.evaluate(({state,mode,on,name,repeat})=>{
       if(__dh.view!==mode)document.querySelector('#swap').click()
       Object.assign(__dh.r,state)
       const c=document.querySelector('#world'),gl=c.getContext('webgl2')
       const sync=new Uint8Array(4),pixels=new Uint8Array(c.width*c.height*4)
       const render=()=>{
         __dh.simulate(()=>{},0)
         gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,sync)
       }
       render();render()
       const ms=[]
       for(let i=0;i<9;i++){
         const t=performance.now()
         render()
         ms.push(performance.now()-t)
       }
       gl.readPixels(0,0,c.width,c.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
       if(!window.framesRT)window.framesRT={}
       let changed=0,max=0
       if(on||repeat){
         const base=framesRT[name]
         for(let i=0;i<base.length;i+=4){
           const d=Math.max(...[0,1,2].map(k=>Math.abs(base[i+k]-pixels[i+k])))
           if(d>4)changed++
           max=Math.max(d,max)
         }
       }else framesRT[name]=pixels
       return {image:repeat?null:c.toDataURL('image/png').split(',')[1],changed,max,ms:ms.sort((a,b)=>a-b)[4],error:gl.getError()}
     },{state:{...createRace(),s,x,y:surface(s,x),v:0,t:s/16},mode,on,name,repeat})
     assert.equal(frame.error,0)
     assert.deepEqual(errors,[])
     if(repeat)assert.ok(frame.changed<12,'Al apagar los rayos cambió la imagen original de '+name)
     if(frame.image)fs.writeFileSync(dir+name+(on?'-rt':'-base')+'.png',Buffer.from(frame.image,'base64'))
     times.push({name,ms:+frame.ms.toFixed(2),changed:frame.changed,max:frame.max})
   }
   return times
 }
 const base=await measure(false)
 await click('pause')
 await click('rays')
 assert.equal(await enabled(),'true')
 await shots('pausa')
 await click('resume')
 const traced=await measure(true)
 await click('pause')
 await click('rays')
 await click('resume')
 const restored=await measure(false,true)
 const table=base.map(({name,ms},i)=>({name,before:(ms+restored[i].ms)/2,rt:traced[i].ms,changed:traced[i].changed,max:traced[i].max}))
 console.table(table)
 fs.writeFileSync(dir+'tiempos.json',JSON.stringify(table,null,2))
 assert.ok(traced.filter(row=>row.changed>300).length>=4)
 await click('pause')
 await p.setViewportSize({width:390,height:844})
 await p.evaluate(()=>window.dispatchEvent(new Event('resize')))
 await click('rays')
 await shots('pausa-vertical')
 await click('home');await click('keyboard')
 await shots('mapa-vertical')
 await p.reload()
 await click('keyboard')
 assert.equal(await enabled(),'true')
 assert.deepEqual(errors,[])
}finally{await browser.close()}
