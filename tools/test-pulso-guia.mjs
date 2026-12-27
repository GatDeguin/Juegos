import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {HeavyBag} from '../src/vision/heavy-bag.mjs'
const travel=[25,40,60].map(kg=>{
 const b=new HeavyBag(false,kg)
 b.hit({direction:[0,0,1],normal:[0,0,-1],point:[0,1.655,.629],speed:5,power:1,transfer:.7,side:-1})
 for(let i=0;i<18;i++)b.advance()
 return b.offset[1]
})
console.log({travel})
assert.ok(travel[0]>travel[1]&&travel[1]>travel[2])
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({offline:true,viewport:{width:960,height:540}})
 const errors=[]
 p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
 await p.addInitScript(()=>{navigator.mediaDevices.getUserMedia=async()=>{throw Error('No camera')}})
 await p.goto(pathToFileURL(process.argv[2]||'Pulso.html').href+'#qa')
 await p.waitForFunction(()=>window.pulso)
 const click=act=>p.locator('[data-act="'+act+'"]').first().click({timeout:12000})
 await click('training')
 for(const mode of ['soga','perita']){
   await click(mode)
   await p.locator('#ritmoGimnasio').waitFor({state:'visible',timeout:6500})
   await p.keyboard.press('Escape')
   await p.locator('#ritmoGimnasio').waitFor({state:'hidden',timeout:6500})
 }
 await click('punches')
 await p.locator('[data-act=demo0]').waitFor({state:'attached'})
 if(process.argv[3])await p.screenshot({path:process.argv[3]+'/guia.jpg'})
 const result=await p.evaluate(()=>{
   const attempts=[]
   const next=n=>{for(let i=0;i<n;i++)pulso.advance()}
   const run=(id,mask)=>{
     pulso.go('training');pulso.activate('punches');pulso.activate(id)
     next(50)
     const demo=pulso.fight.stats.landed
     next(25)
     const b=pulso.fight.bag
     const cleared=pulso.fight.stats.landed===0&&!b.guide.demo
     pulso.inputs.pending|=mask;next(15)
     attempts.push([id,demo,cleared,b.guide.note,b.contactCounts,b.guide.bits])
   }
   for(let i=0;i<10;i++){
     const style=[0,512,1024,4096,8192][i>>1]
     run("demo"+i,style|((i>=8?4:1)<<(i%2)))
     if(i<6)run("bodyDemo"+i,style|(4<<(i%2)))
   }
   pulso.activate("comboGuide")
   const b=pulso.fight.bag
   const series=[]
   for(const bit of [2,1,2,1,2,513,1,2,516,2]){
     pulso.inputs.pending|=bit;next(28)
     series.push([b.guide.note,b.guide.level,b.guide.index])
   }
   pulso.go("pause");pulso.activate("endPractice")
   const log=localStorage.getItem('pulso.saco.v1')
   const weights=[]
   for(const mode of ["bag","bag","bagDrill"]){
     pulso.go("bagMenu");pulso.activate("bagWeight")
     pulso.start(mode);weights.push(pulso.fight.bag.mass)
     pulso.inputs.pending|=1;next(12)
     pulso.go("pause");pulso.activate("endPractice")
   }
   pulso.go("results");pulso.go("bagMenu");pulso.activate("gymLog")
   return {attempts,series,log,weights,history:JSON.parse(localStorage.getItem('pulso.saco.v1')),errors:document.body.innerText.includes('undefined')}
 })
 const wrong=result.attempts.filter(([id,demo,cleared,n])=>demo!==1||!cleared||!n.startsWith('✓'))
 console.log(JSON.stringify({...result,attempts:result.attempts.length,wrong}))
 assert.deepEqual(wrong,[])
 assert.equal(result.log,null)
 assert.deepEqual(result.weights,[60,25,40])
 assert.equal(result.history.length,3)
 assert.equal(result.errors,false)
 assert.ok(result.series.at(-1)[0].includes('completo'))
 assert.deepEqual(errors,[])
}finally{await browser.close()}
