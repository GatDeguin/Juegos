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
     if(this instanceof WaveShaperNode&&dest===this.context.destination){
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
 await p.goto(pathToFileURL(process.argv[2]||'Pulso.html').href+'#qa')
 await p.waitForFunction(()=>window.storyTest)
 await p.keyboard.press('Shift')
 await p.waitForFunction(()=>window.tape&&storyTest.story.foley.ctx?.state==='running')
 await p.evaluate(()=>pulso.start("bag"))
 await p.waitForFunction(()=>pulso.fight.bag.frame>4)
 const info=await p.evaluate(async()=>{
   const foley=storyTest.story.foley,m=foley.club.m,ctx=m.ctx,rate=ctx.sampleRate,marks=[]
   const wait=ms=>new Promise(ok=>setTimeout(ok,ms))
   const mark=name=>marks.push([name,tape.frames.length*2048])
   const {volume,music,effects}=pulso.profile,settings=[volume,music,effects]
   const hits=[]
   const contact=foley.club.contact
   foley.club.contact=function(kind,x,event,hit){
     if(kind==='leather')hits.push([hit.frame,pulso.fight.bag.frame,hit.height,hit.power])
     contact.call(this,kind,x,event,hit)
   }
   for(const bit of [1,8]){
     pulso.start("bag");pulso.inputs.pending|=bit
     for(let i=0;i<19;i++)pulso.advance()
   }
   foley.club.contact=contact
   await wait(850)
   m.mix(volume,0,effects)
   await wait(480)
   const takes=[]
   const play=(name,load,height,side,slip=0,mass=40)=>{
     mark(name)
     foley.play('leather',.5+side*.055,Math.round(load*100),{height,power:1.55*load,compression:.054*load,slip,mass,side})
     takes.push(foley.club.take)
   }
   tape.enabled=true
   mark("sala");await wait(320)
   play("suave",.17,.235,-1);await wait(770)
   play("fuerte",1,.235,-1);await wait(770)
   play("abajo",1,-.204,1);await wait(770)
   play("roce",.27,.165,1,4);await wait(730)
   m.mix(...settings);await wait(450)
   play("1",.65,.235,-1);await wait(260)
   play("2",1,.235,1);await wait(340)
   play("3",.81,-.204,-1,1);await wait(880)
   play("25kg",1,-.204,1,0,25);await wait(730)
   play("60kg",1,-.204,1,0,60);await wait(730)
   m.mix(0,0,0);await wait(620)
   play("mute",1,.235,1);await wait(440)
   tape.enabled=false;mark("end")
   m.mix(...settings)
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
   return {rate,values,settings,hits,takes,shared:foley.ctx===ctx}
 })
 const peak=Math.max(...info.values.map(v=>v.peak)),mute=info.values.at(-1)
 console.log({rate:info.rate,levels:info.settings,peak,muted:mute.peak,duration:mute.end/info.rate,hits:info.hits,takes:info.takes,rms:info.values.map(v=>[v.name,+v.mono.toFixed(4)]),errors})
 if(process.argv[3]){
   const bytes=Buffer.concat((await p.evaluate(()=>blocks)).map(x=>Buffer.from(x,'base64')))
   const header=Buffer.alloc(44);header.write('RIFF');header.writeUInt32LE(bytes.length+36,4);header.write('WAVEfmt ',8);header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(2,22);header.writeUInt32LE(info.rate,24);header.writeUInt32LE(4*info.rate,28);header.writeUInt16LE(4,32);header.writeUInt16LE(16,34);header.write('data',36);header.writeUInt32LE(bytes.length,40)
   fs.writeFileSync(process.argv[3]+'.wav',Buffer.concat([header,bytes]))
   fs.writeFileSync(process.argv[3]+'.json',JSON.stringify(info,null,2))
 }
 assert.ok(peak>.06&&peak<1&&mute.peak<.0001)
 assert.equal(info.hits.length,2)
 assert.ok(info.hits.every(([f,g])=>f===g)&&info.hits[0][2]>0&&info.hits[1][2]<0)
 assert.ok(info.takes.every((v,i,a)=>!i||v!==a[i-1]))
 assert.ok(info.values[2].mono>info.values[1].mono*1.2)
 assert.deepEqual(errors,[])
}finally{await b.close()}
