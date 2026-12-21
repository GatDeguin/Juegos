import fs from 'node:fs'
import {chromium} from 'playwright'
const [dir,src='src/audio.js',mode='play']=process.argv.slice(2)
fs.mkdirSync(dir,{recursive:true})
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage()
 const result=await p.evaluate(async ([code,silent])=>{
  const rate=24000,ctx=new OfflineAudioContext(2,rate*6,rate)
  let now=0,seed=101
  Math.random=()=>((seed=seed*16807%2147483647)/2147483647)
  window.AudioContext=function(){return new Proxy(ctx,{get(o,k){
    if(k==='state')return 'running'
    if(k==='currentTime')return now
    if(k==='resume')return ()=>Promise.resolve()
    const v=o[k];return typeof v==='function'?v.bind(o):v
  }})}
  const {Foley}=await import(URL.createObjectURL(new Blob([code],{type:'text/javascript'})))
  const box=new Foley('pu',()=>silent?0:1),drone=new Foley('ve',()=>silent?0:1)
  dispatchEvent(new Event('pointerdown'));box.mix(true);drone.mix(true)
  for(const [t,kind,x] of [[.2,'block',.3],[.8,'land',.68],[1.47,'swing',.35],[1.83,'counter',.72],[3.3,'charge',.22],[3.66,'shot',.28],[4.1,'charge',.68],[4.6,'kill',.69]]){
    now=t;(t<3?box:drone).play(kind,x)
  }
  const buffer=await ctx.startRendering()
  const pcm=[buffer.getChannelData(0),buffer.getChannelData(1)]
  let peak=0,clips=0,rms=[]
  for(let j=0;j<12;j++){
   let sum=0
   for(let i=j*rate/2;i<(j+1)*rate/2;i++)for(const x of pcm){
    peak=Math.max(peak,Math.abs(x[i]));sum+=x[i]*x[i];if(Math.abs(x[i])>=1)clips++
   }
   rms.push(+Math.sqrt(sum/rate).toFixed(4))
  }
  return {rate,peak,clips,rms,samples:Array.from(pcm[0],(x,i)=>Math.round(32766*Math.min(1,Math.max(-1,(x+pcm[1][i])*.5))))}
 },[fs.readFileSync(src,'utf8'),mode==='mute'])
 const {samples,rate,...stats}=result
 if(mode==='play'&&(stats.rms[0]<.005||stats.rms[1]<.005||stats.rms[6]<.001||stats.rms[9]<.005))throw Error('Faltan sonidos de guardia, impacto, carga o explosión')
 if(stats.clips!==0)throw Error('Se detectó saturación')
 if(mode==='mute'&&stats.peak>.0001)throw Error('Salida sin silenciar '+stats.peak)
 const n=samples.length*2,buf=Buffer.alloc(n+44)
 buf.write('RIFF');buf.writeUInt32LE(n+36,4);buf.write('WAVEfmt ',8)
 buf.writeUInt32LE(16,16);buf.writeUInt16LE(1,20);buf.writeUInt16LE(1,22);buf.writeUInt32LE(rate,24);buf.writeUInt32LE(rate*2,28);buf.writeUInt16LE(2,32);buf.writeUInt16LE(16,34);buf.write('data',36);buf.writeUInt32LE(n,40)
 samples.forEach((x,i)=>buf.writeInt16LE(x,44+i*2))
 fs.writeFileSync(dir+'/ring.wav',buf);fs.writeFileSync(dir+'/ring.json',JSON.stringify(stats));console.log(stats)
}finally{await b.close()}
