import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'
import {run} from './rasante-flight.mjs'
import {Pass} from '../src/rasante/coach.mjs'
import {crossing} from '../src/rasante/signals.mjs'
import {dt} from '../src/rasante/flight.mjs'
import {newCanopy,steer,finalTick} from '../src/rasante/parachute.mjs'

// Listen to the actual game graph, including the transition out of the ice run.
// AudioParam automation runs on the offline clock, independent of GPU speed.
const dir=process.env.RASANTE_FRAMES||'qa/rasante/audio/'
fs.mkdirSync(dir,{recursive:true})
const label=process.argv.includes('--baseline')?'antes':'ahora'
const {frames}=run('ice'),sail=newCanopy(),states=[{...sail}]
while(sail.ticks<finalTick){
 const t=sail.ticks*dt
 steer(sail,t>2&&t<3.5?1:t>4&&t<5.6?-1:0,+(t>5&&t<6.5))
 states.push({...sail})
}
const pass=new Pass(),signals={last:-1}
for(const [i,f] of frames.entries())if(i){
 pass.add(f)
 f.chain=pass.length;f.signal=crossing(frames[i-1],f,f.chain,signals)
}
const js=buildSync({entryPoints:['src/rasante/sound.js'],bundle:true,write:false,format:'iife',globalName:'Sound'}).outputFiles[0].text
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--mute-audio']})
try{
 const p=await browser.newPage()
 await p.addScriptTag({content:js})
 const {sample,stats}=await p.evaluate(async({frames,states,dt})=>{
  const rate=48000,ctx=new OfflineAudioContext(2,rate*25,rate)
  const air=Sound.air(()=>ctx)
  air.start()
  for(let i=0;i<frames.length;i+=2)air.update(frames[i],true,i*dt,i*dt>4&&i*dt<9?'pov':'chase')
  for(const f of frames)if(f.signal)air.signal(f.signal,f,f.t)
  const at=15.5
  air.deploy(at)
  for(const {ticks,bank,brake} of states){
   if(ticks%2)continue
   air.glide(ticks*dt,(states.length-1-ticks)*dt,bank,frames.at(-1).s,at+ticks*dt,brake)
  }
  air.update(null,false,23.61)
  const b=await ctx.startRendering(),l=b.getChannelData(0),r=b.getChannelData(1)
  function read(a,z){
   let xy=0,xx=0,yy=0,peak=0
   for(let i=a*rate;i<z*rate;i++){
    xx+=l[i]**2;yy+=r[i]**2;xy+=l[i]*r[i]
    peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]))
   }
   return {peak:+peak.toFixed(4),rms:+Math.sqrt((xx+yy)/(2*(z-a)*rate)).toFixed(5),correlation:+(xy/Math.sqrt(xx*yy||1)).toFixed(3)}
  }
  const stats={full:read(0,25),flight:read(.5,4),arch:read(5,6.5),skim:read(10,12),falls:read(14,15),
   deploy:read(15.5,16.9),glide:read(18,22),tail:read(24.5,25)}
  const samples=new Int16Array(b.length*2)
  for(let i=0;i<b.length;i++){
   samples[i*2]=Math.round(Math.max(-1,Math.min(1,l[i]))*32767)
   samples[i*2+1]=Math.round(Math.max(-1,Math.min(1,r[i]))*32767)
  }
  const bytes=new Uint8Array(samples.buffer),chunks=[]
  for(let i=0;i<bytes.length;i+=24576)chunks.push(btoa(String.fromCharCode(...bytes.subarray(i,i+24576))))
  return {sample:chunks.join(''),stats}
 },{frames,states,dt})
 const pcm=Buffer.from(sample,'base64'),header=Buffer.alloc(44)
 header.write('RIFF');header.writeUInt32LE(pcm.length+36,4);header.write('WAVEfmt ',8)
 header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(2,22)
 header.writeUInt32LE(48000,24);header.writeUInt32LE(192000,28);header.writeUInt16LE(4,32)
 header.writeUInt16LE(16,34);header.write('data',36);header.writeUInt32LE(pcm.length,40)
 fs.writeFileSync(dir+label+'.wav',Buffer.concat([header,pcm]))
 console.table(stats)
 fs.writeFileSync(dir+label+'.json',JSON.stringify(stats,null,2))
 if(label==='ahora'){
  assert.ok(stats.full.peak<.97&&stats.full.peak>.14,'Pico fuera del margen')
  assert.ok(stats.flight.rms>.02&&stats.flight.correlation<.9,'Viento estéreo')
  assert.ok(stats.skim.rms>stats.flight.rms*1.1,'Relieve del hielo')
  assert.ok(stats.deploy.peak>stats.flight.peak,'Carga de la vela')
  assert.ok(stats.glide.rms>.003&&stats.glide.rms<stats.flight.rms*.65,'Planeo tranquilo')
  assert.equal(stats.tail.peak,0)
  // Inspect the rendered signal and the actual WebM separately. No device
  // permission is needed, even when recording or playing back a clip.
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.addInitScript(()=>{
   navigator.mediaDevices.getUserMedia=()=>{throw Error('Solicitud inesperada de cámara o micrófono')}
   const connect=AudioNode.prototype.connect
   AudioNode.prototype.connect=function(node,...args){
    if(node===this.context.destination){
     const scope=this.context.createAnalyser(),block=new Float32Array(scope.fftSize)
     connect.call(this,scope)
     window.level=()=>{scope.getFloatTimeDomainData(block);return Math.max(...block)}
    }
    return connect.call(this,node,...args)
   }
  })
  await p.goto(pathToFileURL('docs/Rasante.html').href+'?qa=1')
  const click=k=>p.click('[data-do="'+k+'"]')
  await click('ice');await p.waitForFunction(()=>level()>.001)
  await click('sound');await p.waitForFunction(()=>level()<.0001)
  await click('sound');await click('keys');await p.waitForSelector('.ready')
  await p.keyboard.press('Space');await p.waitForFunction(()=>level()>.02)
  await p.keyboard.press('e');await p.waitForSelector('#rec:visible')
  await p.waitForTimeout(650);await p.keyboard.press('p')
  await p.waitForSelector('.download')
  const clip=await p.evaluate(async()=>{
   const file=await (await fetch(document.querySelector('.download').href)).arrayBuffer()
   const ac=new OfflineAudioContext(2,1,48000),b=await ac.decodeAudioData(file)
   return [b.numberOfChannels,b.duration,b.getChannelData(0).some(x=>Math.abs(x)>.02)]
  })
  assert.ok(clip[0]===2&&clip[1]>.1&&clip[2])
  await p.waitForFunction(()=>level()<.0001)
  await p.evaluate(({frames,f})=>{
   const g=__flight
   Object.assign(g.current.f,f)
   g.current.history.splice(0,g.current.history.length,...frames)
   g.finish()
  },run('ice'))
  await click('replay');await p.waitForFunction(()=>level()>.02)
  await p.keyboard.press('m');await p.waitForFunction(()=>level()<.0001)
  await p.keyboard.press('m');await p.waitForFunction(()=>level()>.02)
  await click('play');await p.waitForFunction(()=>level()<.0001)
  assert.deepEqual(errors,[])
  console.log('WebM estéreo, pausa, repetición y tecla M OK')
 }
}finally{await browser.close()}
