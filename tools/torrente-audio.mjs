import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const [file,dir]=process.argv.slice(2)
fs.mkdirSync(dir,{recursive:true})
const b=await chromium.launch({channel:'chrome'})
try{
 const page=await b.newPage({viewport:{width:960,height:540},offline:true})
 await page.addInitScript(()=>{
  const link=AudioNode.prototype.connect
  window.samples=[]
  AudioNode.prototype.connect=function(to,...other){
   if(to===this.context.destination&&this instanceof DynamicsCompressorNode){
    const ctx=this.context,collect=ctx.createScriptProcessor(2048,2,1)
    window.rate=ctx.sampleRate
    link.call(this,collect)
    link.call(collect,to)
    collect.onaudioprocess=e=>{
     if(!window.listening)return
     const a=e.inputBuffer.getChannelData(0),b=e.inputBuffer.getChannelData(1)
     for(let i=0;i<a.length;i+=3)samples.push(a[i],b[i])
    }
   }
   return link.call(this,to,...other)
  }
 })
 await page.goto(pathToFileURL(file).href+'#qa')
 await page.click('#keys')
 await page.waitForFunction(()=>torrente.mode==='ride')
 await page.keyboard.down('Space')
 for(const [pos,ms] of [[15,2200],[315,2350],[530,2350]]){
  await page.evaluate(s=>{torrente.seek(s);window.listening=true},pos)
  await page.waitForTimeout(ms)
 }
 const {rate,raw}=await page.evaluate(()=>{
  window.listening=false
  const t=new Int16Array(samples.map(v=>Math.round(Math.max(-1,Math.min(v,1))*32767)))
  let binary=''
  for(let i=0;i<t.length;i+=4000)binary+=String.fromCharCode(...new Uint8Array(t.slice(i,i+4000).buffer))
  return {rate:Math.round(rate/3),raw:btoa(binary)}
 })
 const data=Buffer.from(raw,'base64'),out=Buffer.alloc(44)
 out.write('RIFF');out.writeUInt32LE(data.length+36,4);out.write('WAVEfmt ',8)
 out.writeUInt32LE(16,16);out.writeUInt16LE(1,20);out.writeUInt16LE(2,22)
 out.writeUInt32LE(rate,24);out.writeUInt32LE(rate*4,28);out.writeUInt16LE(4,32);out.writeUInt16LE(16,34)
 out.write('data',36);out.writeUInt32LE(data.length,40)
 let peak=0,l=0,r=0,silent=0,sum=0,clipped=0
 for(let i=0;i<data.length;i+=4){
  const x=data.readInt16LE(i)/32767,y=data.readInt16LE(i+2)/32767
  peak=Math.max(peak,Math.abs(x),Math.abs(y));l+=x*x;r+=y*y;sum+=x*x+y*y
  if(Math.abs(x)>=1||Math.abs(y)>=1)clipped++
  if(i%6400===6396){if(sum<.00001)silent++;sum=0}
 }
 const stats={seconds:data.length/(4*rate),peak,clipped,silent100ms:silent,l:Math.sqrt(4*l/data.length),r:Math.sqrt(4*r/data.length)}
 console.log(stats)
 fs.writeFileSync(dir+'/audio.wav',Buffer.concat([out,data]))
 fs.writeFileSync(dir+'/audio.json',JSON.stringify(stats))
 assert.ok(stats.seconds>5&&peak>.01&&peak<1)
}finally{await b.close()}
