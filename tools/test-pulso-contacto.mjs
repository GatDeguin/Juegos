// Snapshots only when an output directory is explicitly supplied.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await b.newPage({viewport:{width:1040,height:585},offline:true})
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,140))})
 await p.addInitScript(()=>{navigator.mediaDevices.getUserMedia=()=>{throw Error("No camera")}})
 await p.goto(pathToFileURL(process.argv[2]||'Pulso.html').href+'#qa')
 await p.waitForFunction(()=>window.pulso)
 await p.keyboard.press('Shift')
 await p.waitForFunction(()=>storyTest.story.foley.ctx?.state==='running')
 const result=await p.evaluate(()=>{
   const {story,world}=storyTest
   const photos={},hits=[],data=[]
   const fx=story.foley,play=fx.play
   fx.play=function(kind,x,amount,hit){
     if(kind==="leather")hits.push([hit.frame,pulso.fight.bag.frame,hit.height])
     return play.call(this,kind,x,amount,hit)
   }
   story.options.pov=2
   const advance=n=>{for(let i=0;i<n;i++)pulso.advance()}
   for(const [id,bit] of [['alta',1],['baja',8]]){
     pulso.start('bag');advance(18)
     const f=pulso.fight,m=f.bag
     const draw=key=>{
       world.draw(1/60,f,0)
       const can=[...document.querySelectorAll('canvas')].sort((a,b)=>b.width*b.height-a.width*a.height)[0]
       photos[key]=can.toDataURL('image/jpeg',.92).split(',')[1]
     }
     draw(id+'0')
     pulso.inputs.pending|=bit
     for(let i=0;i<18&&!m.impact;i++)advance(1)
     const t=m.frame
     const touch=f.ring.hands[bit===1?0:1].touch
     if(!touch||touch.bagContact!==m.impact)throw Error("Contact mismatch")
     const load0=m.give(touch)
     advance(2);draw(id+'2')
     const load2=m.give(touch)
     advance(5);draw(id+'7')
     const load7=m.give(touch)
     advance(15);draw(id+'22')
     data.push({id,t,loads:[load0,load2,load7,m.give(touch)],offset:m.offset,points:m.score,events:f.stats.landed})
   }
   return {photos,hits,data}
 })
 console.log(JSON.stringify({hits:result.hits,data:result.data,errors}))
 if(process.argv[3])for(const [id,base64] of Object.entries(result.photos))fs.writeFileSync(process.argv[3]+'/ring-'+id+'.jpg',Buffer.from(base64,'base64'))
 assert.equal(result.hits.length,2)
 assert.ok(result.hits.every(([a,b])=>a===b)&&result.hits[0][2]>0&&result.hits[1][2]<0)
 for(const {loads:[a,b,c,d],offset,events} of result.data){
  assert.ok(a<b&&b>c&&c>0&&d===0&&offset[1]>.02&&events===1)
 }
 assert.deepEqual(errors,[])
}finally{await b.close()}
