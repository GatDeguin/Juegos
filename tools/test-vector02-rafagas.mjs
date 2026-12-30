import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'

// Señal tras el maestro. No activar la salida física ni añadir música.
const dir=resolve('src/vector02')
const code=buildSync({stdin:{contents:readFileSync(resolve(dir,'audio.js'),'utf8')+'\nexport {mixer}',
 resolveDir:dir},write:false,bundle:true,format:'iife',globalName:'VZ'}).outputFiles[0].text
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--disable-background-networking']})
try{
 const page=await browser.newPage({offline:true})
 await page.addScriptTag({content:code})
 for(const rate of [44100,48000]){
  const result=await page.evaluate(async hz=>{
   const ctx=new OfflineAudioContext(2,hz*17,hz),bus=VZ.mixer(ctx),pending=[]
   bus.setVolume(1)
   const at=(time,fn)=>pending.push(ctx.suspend(time).then(()=>{fn();return ctx.resume()}))
   const kinds=['guard','hound','drone','boss'],surfaces=['metal','glass','ceramic']
   const shot=(kind,x,followup)=>bus.play('throw',x,0,{thrown:false,duration:.31,z:-7,kind,followup})
   const breakProp=(surface,x,destroyed)=>bus.play('shatter',x,0,{surface,destroyed,distance:7})
   kinds.forEach((kind,i)=>{
     at(.1+2*i,()=>shot(kind,.09,false))
     at(1.1+2*i,()=>shot(kind,.91,true))
   })
   surfaces.forEach((surface,i)=>{
     at(8.1+2*i,()=>breakProp(surface,.09,false))
     at(9.1+2*i,()=>breakProp(surface,.91,true))
   })
   for(let j=0;j<24;j++)at(14.1+j*.079,()=>{
     const x=j%2?.1:.9
     shot(kinds[Math.floor(j/3)%4],x,j%3!==0)
     shot(kinds[(Math.floor(j/3)+1)%4],1-x,j%3!==1)
     breakProp(surfaces[j%3],1-x,j%2===0)
     if(j%2===0)bus.play('shot',.5,1)
     if(j%6===0)bus.play('danger')
   })
   at(16.1,()=>bus.setVolume(0))
   at(16.4,()=>{shot('guard',.09,false);breakProp('glass',.91,true)})
   const pcm=await ctx.startRendering()
   await Promise.all(pending)
   const L=pcm.getChannelData(0),R=pcm.getChannelData(1)
   function band(start,len){
     let l=0,r=0,peak=0,mono=0,edges=0,last=0
     const a=Math.round(start*hz),b=a+Math.round(len*hz)
     for(let j=a;j<b;j++){
       const m=(L[j]+R[j])*.5
       l+=L[j]**2;r+=R[j]**2
       mono+=m*m;edges+=(m-last)**2;last=m
       peak=Math.max(peak,Math.abs(L[j]),Math.abs(R[j]))
     }
     return {l,r,peak,rms:Math.sqrt(mono/(b-a)),edge:Math.sqrt(edges/(mono||1))}
   }
   return {shots:kinds.map((_,i)=>[band(.1+i*2,.11),band(1.1+i*2,.11)]),
     breaks:surfaces.map((_,i)=>[band(8.1+i*2,.36),band(9.1+i*2,.36)]),
     stress:band(14.1,2),mute:band(16.3,.65),all:band(0,17)}
  },rate)
  for(const [l,r] of [...result.shots,...result.breaks]){
    assert.ok(l.l>l.r*2&&r.r>r.l*2,'Dirección')
    assert.ok(Math.min(l.rms,r.rms)>.001,'Ataque perdido')
  }
  for(const [first,next] of result.shots)assert.ok(next.rms<first.rms,'Continuación de ráfaga')
  for(const [hit,broken] of result.breaks)assert.ok(broken.rms>hit.rms,'Rotura')
  for(const data of [result.shots,result.breaks]){
    const edge=data.map(([first])=>first.edge)
    assert.ok(Math.max(...edge)>Math.min(...edge)*1.2,'Contraste de timbre')
  }
  assert.ok(result.all.peak<.99&&result.stress.rms>.02&&result.mute.peak<.00001)
  console.log(rate,'Hz',result.all.peak,'pico',result.stress.rms,'RMS en combate',result.mute.peak,'silencio')
 }
}finally{await browser.close()}
