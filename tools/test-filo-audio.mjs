import fs from 'node:fs'
import {chromium} from 'playwright'
const [dir,src='src/filo/audio.js',mode='play']=process.argv.slice(2)
fs.mkdirSync(dir,{recursive:true})
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage()
 const result=await p.evaluate(async ([code,silent])=>{
  const rate=24000,ctx=new OfflineAudioContext(2,rate*6,rate)
  let now=0,seed=101
  Math.random=()=>((seed=seed*16807%2147483647)/2147483647)
  window.AudioContext=function(){return new Proxy(ctx,{get(o,k){
    if(k==='currentTime')return now
    if(k==='resume')return ()=>Promise.resolve()
    const v=o[k];return typeof v==='function'?v.bind(o):v
  }})}
  const {sound}=await import(URL.createObjectURL(new Blob([code],{type:'text/javascript'})))
  const a=sound();a.init(!silent)
  for(let i=0;i<360;i++){
    now=i/60
    const air=now>1.35&&now<2.1,rail=now>2.53&&now<2.99
    a.play({lean:.68*Math.sin(now*2.9),v:21,d:now*21,t:now,brake:0,edge:.75*(.5+.5*Math.sin(now*5.3)),land:Math.abs(now-2.1)<.06?1:0,rail,airTime:air?.5:0},{ice:Math.min(1,Math.max(0,(now-3.2)*3),Math.max(0,(5.3-now)*3)),storm:0})
    if(i===81)a.ping('jump')
    if(i===126)a.ping('land')
    if(i===153)a.ping('rail')
    if(i===235)a.ping('gate')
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
 if(stats.clips!==0)throw Error('Se detectó saturación')
 if(mode==='mute'&&stats.peak>.0001)throw Error('Salida sin silenciar '+stats.peak)
 const n=samples.length*2,buf=Buffer.alloc(n+44)
 buf.write('RIFF');buf.writeUInt32LE(n+36,4);buf.write('WAVEfmt ',8)
 buf.writeUInt32LE(16,16);buf.writeUInt16LE(1,20);buf.writeUInt16LE(1,22);buf.writeUInt32LE(rate,24);buf.writeUInt32LE(rate*2,28);buf.writeUInt16LE(2,32);buf.writeUInt16LE(16,34);buf.write('data',36);buf.writeUInt32LE(n,40)
 samples.forEach((x,i)=>buf.writeInt16LE(x,44+i*2))
 fs.writeFileSync(dir+'/mezcla.wav',buf);fs.writeFileSync(dir+'/mezcla.json',JSON.stringify(stats));console.log(stats)
}finally{await b.close()}