// Isolate and measure each effect at a known video time. This is a file
// test. It cannot infer the latency of an actual speaker, TV or bluetooth link.
import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'
import fs from 'node:fs'
import path from 'node:path'
const dir=process.env.RASANTE_FRAMES||'qa/rasante/audio'
fs.mkdirSync(dir,{recursive:true})
const fx=['menu','in','out','open','rift','arch','water','eighty','century','seal','result','hielo','madera','agua','roca','cabo','salto','pausa']
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--disable-gpu']})
try{
 const p=await browser.newPage()
 await p.addScriptTag({content:buildSync({entryPoints:['src/rasante/sound.js'],bundle:true,write:false,format:'iife',globalName:'Sound'}).outputFiles[0].text})
 const {report,pcm}=await p.evaluate(async fx=>{
  const hz=48000
  const len=k=>k==='cabo'?2.5:k==='salto'?1.95:1
  const total=fx.reduce((s,k)=>s+len(k),.25)
  const ctx=new OfflineAudioContext(2,total*hz,hz)
  const air=Sound.air(()=>ctx)
  air.start()
  const rows=[]
  let pos=.125
  for(const k of fx){
   const f={t:pos,x:7,s:1673,roll:-.28,speed:54,splash:{arm:'left'},hit:{speed:54,material:k,side:k==='roca'?1:-1}}
   rows.push({k,at:pos,len:len(k)})
   if(k==='salto')air.pushOff(pos)
   else if(k==='cabo')air.deploy(pos)
   else if(k==='pausa'){air.signal('seal',f,pos);air.silence(pos+.014)}
   else if(['hielo','roca','agua','madera'].includes(k))air.note(true,f,pos)
   else air.signal(k,f,pos)
   pos+=len(k)
  }
  const audio=await ctx.startRendering()
  const left=audio.getChannelData(0),right=audio.getChannelData(1)
  const pcm=new Int16Array(left.length*2)
  for(let i=0;i<left.length;i++){pcm[i*2]=Math.round(left[i]*32767);pcm[i*2+1]=Math.round(right[i]*32767)}
  for(const row of rows){
   const start=Math.round(row.at*hz),n=Math.round(row.len*hz)
   let onset=-1,l=0,r=0,m=0,peak=0,release=0,early=0
   for(let j=0;j<n;j++){
    const x=left[start+j],y=right[start+j],p=Math.max(Math.abs(x),Math.abs(y))
    if(p>.001&&onset===-1)onset=j
    l+=x*x;r+=y*y;m+=.25*(x+y)**2
    peak=Math.max(peak,p)
    if(j>=.085*hz)release=Math.max(release,p)
    if(j<.024*hz)early=Math.max(early,p)
   }
   Object.assign(row,{onset,onsetMs:onset/48,peak,early,left:Math.sqrt(l/n),right:Math.sqrt(r/n),monoRatio:Math.sqrt(2*m/(l+r)),after85ms:release})
  }
  const bytes=new Uint8Array(pcm.buffer),chunks=[]
  for(let j=0;j<bytes.length;j+=24576)chunks.push(btoa(String.fromCharCode(...bytes.subarray(j,j+24576))))
  return {report:rows,pcm:chunks.join('')}
 },fx)
 const data=Buffer.from(pcm,'base64'),header=Buffer.alloc(44)
 header.write('RIFF');header.writeUInt32LE(data.length+36,4);header.write('WAVEfmt ',8)
 header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(2,22)
 header.writeUInt32LE(48000,24);header.writeUInt32LE(192000,28);header.writeUInt16LE(4,32)
 header.writeUInt16LE(16,34);header.write('data',36);header.writeUInt32LE(data.length,40)
 fs.writeFileSync(path.join(dir,'efectos.wav'),Buffer.concat([header,data]))
 fs.writeFileSync(path.join(dir,'efectos.json'),JSON.stringify(report,null,2))
 const item=k=>report.find(r=>r.k===k)
 for(const r of report){
  assert.ok(r.onset>=0&&r.onset<=800,r.k+' inicia fuera de un cuadro')
  assert.ok(r.peak<.94&&r.early>.005,r.k+' nivel')
  assert.ok(r.monoRatio>.59,r.k+' fase')
 }
 assert.ok(item('pausa').after85ms<.0001)
 assert.ok(item('result').peak<item('seal').peak)
 assert.ok(item('water').left>item('water').right&&item('roca').right>item('roca').left)
 console.log(fx.length,'efectos. Demora máxima en ms',Math.max(...report.map(r=>r.onsetMs)),'Pico',Math.max(...report.map(r=>r.peak)), 'mono',Math.min(...report.map(r=>r.monoRatio)))
}finally{await browser.close()}
