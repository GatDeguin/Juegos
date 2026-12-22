import {chromium} from 'playwright'
import {buildSync} from 'esbuild'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const dir=process.argv[2]||'qa/desnivel/rsi/pulso/06'
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage()
 const js=buildSync({stdin:{contents:"import {RideAudio} from './src/desnivel/audio.js';window.Ride=RideAudio",resolveDir:process.cwd()},bundle:true,write:false}).outputFiles[0].text
 await p.addScriptTag({content:js})
 const info=await p.evaluate(async()=>{
   const ride=new Ride(),mix=new OfflineAudioContext(2,6*24000,24000)
   window.AudioContext=class{constructor(){return mix}}
   ride.enable()
   // La suspensión programada sólo detiene el reloj para programar eventos.
   // Las voces de carrera se disparan con la rama de transporte activo.
   ride.ctx=new Proxy(mix,{get(ctx,key){
     if(key==='state')return 'running'
     const v=ctx[key]
     return typeof v==='function'?v.bind(ctx):v
   }})
   const stops=[]
   for(let i=1;i<360;i++){
     const t=i/60
     stops.push(mix.suspend(t).then(()=>{
       const s=t<1?144+t*17:t<2?612+(t-1)*16:t<4?730+19*(t-2):t<5?1230+17*(t-4):0
       const r={s,v:18,x:0,lean:Math.sin(t*7)*.45,brake:t>1.5&&t<2?.85:0,air:t>2.6&&t<3.8,impact:.87}
       if(i===120)ride.cue('tram',r)
       if(i===228)ride.cue('land',r)
       ride.drive(t>=5?null:r)
       return mix.resume()
     }))
   }
   const render=await mix.startRendering()
   await Promise.all(stops)
   const a=render.getChannelData(0),b=render.getChannelData(1)
   const samples=[],rms=[]
   let peak=0
   for(let i=0;i<a.length;i+=2){
     peak=Math.max(peak,Math.abs(a[i]),Math.abs(b[i]))
     const m=.5*(a[i]+b[i])
     const k=Math.floor(i/12000)
     rms[k]=(rms[k]||0)+m*m/6000
     samples.push(Math.round(32767*m))
   }
   return {peak,rms:rms.map(x=>Math.sqrt(x)),samples}
 })
 const {peak,rms,samples}=info
 const raw=Buffer.from(Int16Array.from(samples).buffer),head=Buffer.alloc(44)
 head.write('RIFF');head.writeUInt32LE(36+raw.length,4);head.write('WAVEfmt ',8);head.writeUInt32LE(16,16)
 head.writeUInt16LE(1,20);head.writeUInt16LE(1,22);head.writeUInt32LE(12000,24);head.writeUInt32LE(24000,28)
 head.writeUInt16LE(2,32);head.writeUInt16LE(16,34);head.write('data',36);head.writeUInt32LE(raw.length,40)
 fs.writeFileSync(dir+'/sonido.wav',Buffer.concat([head,raw]))
 fs.writeFileSync(dir+'/sonido.json',JSON.stringify({peak,rms}))
 console.log(peak,rms)
 assert.ok(peak<.99&&rms.slice(0,10).every(x=>x>.001)&&rms.at(-1)<.001)
}finally{await b.close()}
