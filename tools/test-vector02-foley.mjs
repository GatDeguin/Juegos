import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'

const script=buildSync({stdin:{contents:`
 export {createFoley} from './src/vector02/audio-foley.js'
 export {soundField} from './src/vector02/audio-space.js'
 export {Mission} from './src/vector02/mission.js'
 export {checkpoint} from './src/vector02/case.js'
`,resolveDir:process.cwd()},bundle:true,write:false,globalName:'Kit',format:'iife'}).outputFiles[0].text
const browser=await chromium.launch({channel:'chrome',args:['--disable-background-networking','--mute-audio']})
try{
 const page=await browser.newPage({offline:true})
 await page.addScriptTag({content:script})
 const rows=await page.evaluate(async()=>{
   const {createFoley,soundField,Mission,checkpoint}=Kit,rows=[]
   const levels=(buf,start=0,end=buf.duration)=>{
     let peak=0,l=0,r=0
     const n=Math.floor(buf.sampleRate*end),a=Math.floor(buf.sampleRate*start)
     const x=buf.getChannelData(0),y=buf.getChannelData(1)
     for(let i=a;i<n;i++){
       peak=Math.max(peak,Math.abs(x[i]),Math.abs(y[i]))
       l+=x[i]*x[i];r+=y[i]*y[i]
     }
     return {peak,l:Math.sqrt(l/(n-a)),r:Math.sqrt(r/(n-a))}
   }
   for(const rate of [44100,48000]){
     for(const [slot,abort] of [[0,false],[2,false],[3,false],[3,true]]){
       const ctx=new OfflineAudioContext(2,rate*2,rate)
       const f=createFoley(ctx,{near:ctx.destination,world:ctx.destination})
       const g=new Mission(checkpoint(0,1),{armory:3})
       g.phase='fight';g.slot=slot;g.ammo[g.weapon]=1;g.units=[]
       const points=[],ready=[]
       const original=AudioBufferSourceNode.prototype.start
       AudioBufferSourceNode.prototype.start=function(...args){points.push(args[0]);return original.apply(this,args)}
       try{
         for(let i=1;i<=80;i++)ready.push(ctx.suspend(i/60).then(async()=>{
           g.update(1/60,{covered:!abort||i<=30,aim:g.aim,swap:-1})
           f.update(g)
           await ctx.resume()
         }))
         const buf=await ctx.startRendering()
         await Promise.all(ready)
         rows.push({rate,weapon:g.weapon,abort,contacts:points.length,tail:levels(buf,g.gun.reload*.75).peak,...levels(buf)})
       }finally{AudioBufferSourceNode.prototype.start=original}
     }
     const ctx=new OfflineAudioContext(2,rate*3,rate),out=ctx.destination
     const spatial=soundField(ctx,out),foley=createFoley(ctx,{near:out,world:out,spatial})
     const u={hp:4,kind:'hound',x:-4,z:-3,y:0,age:1},g={camera:{x:0,y:1.6,z:0},t:0,units:[u],phase:'fight',sector:{m:0}}
     spatial.update({...g,units:[]})
     const tasks=[]
     for(let i=1;i<=110;i++)tasks.push(ctx.suspend(i/60).then(async()=>{
       g.t=i/60
       if(i===47){u.grounded=true;u.collapse=1}
       u.z+=.026
       foley.update(g)
       if(i===89)foley.play('medevac',ctx.currentTime+.003,.7,0,{step:'grip',x:4,y:1,z:-1})
       await ctx.resume()
     }))
     const buf=await ctx.startRendering()
     await Promise.all(tasks)
     rows.push({rate,walk:levels(buf,0,.76),drop:levels(buf,.81,1.15),still:levels(buf,1.19,1.41),grip:levels(buf,1.49,1.79)})
     spatial.dispose()
   }
   return rows
 })
 for(const row of rows){
   if(row.walk){
     assert.ok(row.walk.l>row.walk.r&&row.drop.l>row.drop.r)
     assert.ok(row.still.peak<.00001&&row.grip.r>row.grip.l)
   }else{
     assert.equal(row.contacts,row.abort?4:row.weapon===2?8:7)
     assert.ok(row.peak>.08&&row.peak<.6)
     assert.ok(row.abort?row.tail===0:row.tail>.01)
   }
 }
 console.log('Foley · 44,1 y 48 kHz · recarga V-9, Fulgor y Trueno, interrupción, apoyos, caída y auxilio')
}finally{await browser.close()}
