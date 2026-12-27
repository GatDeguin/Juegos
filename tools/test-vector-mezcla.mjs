import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs'
// Captura interna paralela al destino. Sin micrófono ni cambios del sistema.
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await b.newPage({viewport:{width:800,height:450},offline:true})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.addInitScript(()=>{
   navigator.mediaDevices.getUserMedia=async()=>{throw Error('Sin cámara')}
   const original=AudioNode.prototype.connect
   AudioNode.prototype.connect=function(dest,...args){
     const r=original.call(this,dest,...args)
     if(this instanceof DynamicsCompressorNode&&dest===this.context.destination){
       const rec=this.context.createScriptProcessor(2048,2,2)
       const tape=window.tape={rec,frames:[],enabled:false}
       rec.onaudioprocess=({inputBuffer:buf})=>{
         if(!tape.enabled)return
         tape.frames.push([buf.getChannelData(0).slice(),buf.getChannelData(1).slice()])
       }
       original.call(this,rec)
       original.call(rec,dest)
     }
     return r
   }
 })
 await p.goto(pathToFileURL(process.argv[2]||'VectorZero-Webcam.html').href+'#qa')
 await p.waitForFunction(()=>window.storyTest)
 await p.keyboard.press('Shift')
 await p.waitForFunction(()=>window.tape&&storyTest.audio.rack?.ctx.state==='running')
 const info=await p.evaluate(async()=>{
   const q=storyTest, audio=q.audio, rack=audio.rack,foley=q.story.foley,ctx=rack.ctx
   if(foley.ctx!==ctx)throw Error('buses separados')
   const rate=ctx.sampleRate, marks=[]
   // La secuencia activa el mismo mezclador y eventos que el bucle.
   const update=audio.update, mix=foley.mix
   let level=0
   audio.update=()=>update.call(audio,2,level,true,false)
   foley.mix=()=>mix.call(foley,true)
   const wait=ms=>new Promise(ok=>setTimeout(ok,ms))
   const mark=name=>marks.push([name,tape.frames.length*2048])
   const play=(name,x=.5)=>{mark(name);audio.play(name,x);foley.play(name,x)}
   const settings=audio.levels.slice()
   audio.mix(settings[0],0,settings[2])
   await wait(700)
   tape.enabled=true
   play('danger',.07);await wait(550)
   play('danger',.93);await wait(550)
   play('shot');await wait(310)
   play('shot');play('hit',.22);await wait(350)
   play('shot');play('kill',.74);await wait(650)
   audio.mix(...settings)
   audio.update()
   play('travel');await wait(690)
   play('start');await wait(460)
   level=1
   play('danger',.85);await wait(280)
   play('cover');await wait(180)
   play('blocked',.85);await wait(510)
   play('reload');await wait(400)
   play('uncover');await wait(115)
   for(let i=0;i<8;i++){play('shot');play(i%3===2?'kill':'hit',.22+.08*i);await wait(125)}
   play('empty');await wait(225)
   play('damage');await wait(630)
   play('tick');await wait(320)
   play('rescue');await wait(740)
   audio.mix(0,0,0);await wait(600)
   play('mute');audio.play('shot');foley.play('kill');await wait(450)
   tape.enabled=false;mark('end')
   audio.mix(...settings)
   audio.update=update;foley.mix=mix
   // Conservar coma flotante para medir sobrepicos antes de exportar.
   const len=tape.frames.length*2048
   const pcm=new Int16Array(len*2)
   const values=[]
   for(let i=0;i<marks.length-1;i++){
     const [name,a]=marks[i],end=marks[i+1][1]
     let peak=0,l=0,r=0,m=0
     for(let j=a;j<end;j++){
       const ch=tape.frames[j>>11],x=ch[0][j%2048],y=ch[1][j%2048]
       l+=x*x;r+=y*y;m+=((x+y)*.5)**2;peak=Math.max(peak,Math.abs(x),Math.abs(y))
       pcm[2*j]=Math.max(-1,Math.min(1,x))*32767;pcm[2*j+1]=Math.max(-1,Math.min(1,y))*32767
     }
     const rms=sum=>Math.sqrt(sum/Math.max(1,end-a))
     values.push({name,start:a,end,peak,l:rms(l),r:rms(r),mono:rms(m)})
   }
   const bytes=new Uint8Array(pcm.buffer)
   window.blocks=[]
   for(let i=0;i<bytes.length;i+=24576)blocks.push(btoa(String.fromCharCode(...bytes.subarray(i,i+24576))))
   return {rate,values,settings,shared:foley.ctx===ctx}
 })
 const mix=info.values.filter(v=>v.name==='danger'),peak=Math.max(...info.values.map(v=>v.peak))
 const mute=info.values.at(-1)
 console.log({rate:info.rate,shared:info.shared,levels:info.settings,peak,dangers:mix.map(v=>[v.l,v.r]),muted:mute.peak,duration:mute.end/info.rate,errors})
 if(process.argv[3]){
   const bytes=Buffer.concat((await p.evaluate(()=>blocks)).map(x=>Buffer.from(x,'base64')))
   const header=Buffer.alloc(44);header.write('RIFF');header.writeUInt32LE(bytes.length+36,4);header.write('WAVEfmt ',8);header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(2,22);header.writeUInt32LE(info.rate,24);header.writeUInt32LE(4*info.rate,28);header.writeUInt16LE(4,32);header.writeUInt16LE(16,34);header.write('data',36);header.writeUInt32LE(bytes.length,40)
   fs.writeFileSync(process.argv[3]+'.wav',Buffer.concat([header,bytes]))
   fs.writeFileSync(process.argv[3]+'.json',JSON.stringify(info,null,2))
 }
 assert.ok(peak>.06&&peak<1&&mute.peak<.0001)
 assert.ok(mix[0].l>mix[0].r*1.35&&mix[1].r>mix[1].l*1.35)
 assert.ok(info.values.some(x=>x.name==='reload'&&x.mono>.001))
 assert.deepEqual(errors,[])
}finally{await b.close()}
