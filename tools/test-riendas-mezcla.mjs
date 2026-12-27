// Compara la mezcla del módulo de producción de forma determinista, sin entrada de audio.
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const file=process.argv.includes('--antes')?'A':'B'
const dst='qa/crecida/contraste/'+file
fs.mkdirSync(dst,{recursive:true})
const js=buildSync({entryPoints:['src/crecida/audio.js'],format:'iife',globalName:'sfx',write:false,bundle:true,loader:{'.pcm':'binary'}}).outputFiles[0].text
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({offline:true})
 await p.addScriptTag({content:js})
 const report={}
 const probes=['izquierda','derecha','izquierda-seco','derecha-seco']
 for(const surface of (process.argv.includes('--aviso')?probes:['barro','charco','madera','polvo','arena','alto','pasos',...probes])){
   const {samples,...m}=await p.evaluate(async surface=>{
     let ctx,now=0,init=233
     Math.random=()=>{init=(Math.imul(init,1664525)+1013904223)>>>0;return init/4294967296}
     const duration=surface==='pasos'?9:2,sr=24000,times=[]
     window.AudioContext=class extends OfflineAudioContext {
        constructor(){super(2,sr*duration,sr);ctx=this}
        get currentTime(){return now}
        createBufferSource(){
          const node=super.createBufferSource(),start=node.start.bind(node)
          node.start=(at=now,...args)=>{if(!node.loop)times.push(at);start(at,...args)}
          return node
        }
     }
     const s=sfx.ambiente(),g={dry:surface.endsWith('-seco')||['arena','polvo'].includes(surface),clock:0,effort:1,s:surface==='madera'?192:10,speed:5.2,limit:200,dir:1}
     s.start()
     for(let i=0;i<duration*60;i++){
       now=i/60;g.clock=now
       if(surface==='pasos'){
          g.dry=now>=6;g.s=now>3&&now<6?192:44;g.speed=now<3?2.18:now<6?5.2:9.75;g.effort=1-now/9;g.pace=now+Math.max(0,now-3)*.48+Math.max(0,now-6)*.54
       }
       s.set(g,now,false)
       if(surface==='pasos'){
          const j=i%60
          if((now<3?[0,15,30,45]:now<6?[0,2,21,23,42,44]:[0,5,11,16,30,35,41,46]).includes(j))s.emit(g,'casco',i%4,now<3?(j%2?'charco':'barro'):now<6?'madera':'arena')
       }else if(i===48&&/izquierda|derecha/.test(surface))s.emit(g,'aviso',surface.startsWith('izquierda')?-1:1)
       else if(i===48)s.emit(g,surface==='alto'?'alto':'casco',0,surface)
     }
     const audio=await ctx.startRendering()
     const channels=[audio.getChannelData(0),audio.getChannelData(1)]
     const rms=x=>Math.sqrt(x.reduce((s,v)=>s+v*v,0)/x.length)
     const rmsWindow=(a,b)=>channels.map(c=>rms(c.subarray(Math.floor(sr*a),Math.floor(sr*b))))
     const samples=new Int16Array(audio.length*2)
     let peak=0
     for(let i=0;i<audio.length;i++)for(let k=0;k<2;k++){
        const v=channels[k][i];peak=Math.max(peak,Math.abs(v));samples[2*i+k]=Math.round(v*32767)
     }
     const bg=rmsWindow(.55,.77),event=rmsWindow(.81,.95)
     return {peak,bg,event,breaths:s.report().breaths,deltaDb:20*Math.log10(Math.hypot(...event)/Math.hypot(...bg)),times,samples:Array.from(samples)}
   },surface)
   const data=Buffer.from(Int16Array.from(samples).buffer)
   const head=Buffer.alloc(44)
   head.write('RIFF');head.writeUInt32LE(36+data.length,4);head.write('WAVEfmt ',8)
   head.writeUInt32LE(16,16);head.writeUInt16LE(1,20);head.writeUInt16LE(2,22)
   head.writeUInt32LE(24000,24);head.writeUInt32LE(96000,28);head.writeUInt16LE(4,32);head.writeUInt16LE(16,34);head.write('data',36);head.writeUInt32LE(data.length,40)
   fs.writeFileSync(dst+'/'+surface+'.wav',Buffer.concat([head,data]))
   report[surface]=m;console.log(surface,m.peak.toFixed(4),m.deltaDb.toFixed(1),m.event.map(v=>v.toFixed(4)))
   assert.ok(m.peak>0&&m.peak<1)
   if(surface!=='pasos')assert.equal(m.times[0],.8)
   else assert.ok(m.breaths>=3)
   if(surface.startsWith('izquierda'))assert.ok(m.event[0]>m.event[1]*1.4&&m.deltaDb>1.8)
   if(surface.startsWith('derecha'))assert.ok(m.event[1]>m.event[0]*1.4&&m.deltaDb>1.8)
 }
 if(!process.argv.includes('--aviso'))fs.writeFileSync(dst+'/mezcla.json',JSON.stringify(report,null,2))
}finally{await b.close()}
