// Exercise the production graph, including the embedded MP3s, with no
// network or device input. Node supplies exactly the same ride for both seas.
import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'
import {run} from './brava-cases.mjs'
import {wipeout} from '../src/brava/wipeout.mjs'
import {discharge} from '../src/brava/weather.js'

const code=buildSync({entryPoints:['src/brava/sound.js'],bundle:true,write:false,
 loader:{'.mp3':'binary'},format:'iife',globalName:'BravaSound',target:'es2022'}).outputFiles[0].text
const frames=tape=>tape.filter((_,i)=>i%2===0).map(({rails,pulses,wake,distances,origin,...s})=>({...s,origin:!!origin}))
const full=frames(run('grab')),fall=frames(wipeout(run('depie'))).slice(-100)
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage({offline:true})
 await page.addScriptTag({content:code})
 const render=(states,wind,pov)=>page.evaluate(async({states,wind,pov})=>{
   const sr=48000,end=states.length/30
   const ctx=new OfflineAudioContext(2,Math.ceil((end+.6)*sr),sr)
   const starts=[],create=ctx.createBufferSource.bind(ctx)
   ctx.createBufferSource=()=>{
     const node=create(),start=node.start.bind(node)
     node.start=(...args)=>{
       if(!node.loop)starts.push({time:args[0],span:node.buffer.duration})
       return start(...args)
     }
     return node
   }
   const mix=BravaSound.oceanMix(ctx)
   if(!await mix.ready)throw Error('Audio incompleto')
   for(let i=0;i<states.length;i++){
     const s=states[i]
     if(s)mix.update({...s,wind},pov,i/30)
     else mix.silence(i/30)
   }
   mix.silence(end)
   const audio=await ctx.startRendering(),l=audio.getChannelData(0),r=audio.getChannelData(1)
   function levels(a,b){
     let n=0,sum=0,side=0,peak=0
     for(let i=Math.floor(a*sr);i<Math.min(l.length,Math.floor(b*sr));i++){
       sum+=l[i]**2+r[i]**2;side+=(l[i]-r[i])**2
       peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]));n++
     }
     return {peak,rms:Math.sqrt(sum/(2*n)),width:Math.sqrt(side/n)}
   }
   return {mix:levels(0,end),tail:levels(end+.4,end+.59).peak,
     events:starts.filter(x=>x.span>1.8),pause:levels(1.55,1.94).peak}
 },{states,wind,pov})
 for(const wind of [false,true]){
   const {mix,tail,events}=await render(full,wind,wind)
   console.log(wind?'Sudestada':'Atardecer',mix,tail)
   assert.ok(mix.peak<.985&&mix.rms>.045&&mix.rms<.21&&mix.width>.04)
   assert.ok(tail<.00001)
   const thunder=events.filter(x=>x.span>4)
   assert.equal(thunder.length,wind?4:0)
   for(const {time} of thunder){
     // Thunder arrives well after the visible peak of the same flash.
     assert.ok(Array.from({length:51},(_,j)=>time-1.05-j/50).some(t=>discharge(t,true,false)>.58))
   }
 }
 const dive=[]
 for(const pov of [true,false]){
   const {events,mix,tail}=await render(fall,false,pov)
   const entry=events.find(e=>e.span>2.8),air=events.find(e=>e.span<2)
   assert.ok(entry&&air&&mix.peak<.985&&tail<.00001)
   assert.ok(Math.abs(entry.time-fall.findIndex(s=>s.origin&&s.age>=s.impact)/30)<.001)
   dive.push(air.time-entry.time)
 }
 assert.ok(dive[0]<.06&&dive[1]>.37&&dive[1]<.51)
 // Pause during thunder, then seek back into the same roll. Starting a
 // second roll on top of an old one or leaking across silence would fail.
 const section=full.slice(235,265)
 const paused=await render([...section,...Array(30).fill(null),...section],true,true)
 assert.ok(paused.pause<.00001)
 assert.equal(paused.events.filter(e=>e.span>4).length,2)
 console.log('Pausa, reanudación, cuatro truenos y dos inmersiones OK',dive)
}finally{await browser.close()}
