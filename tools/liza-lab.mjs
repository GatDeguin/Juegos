// Pruebas locales en Chrome, sin acceder a una cámara real.
import {chromium} from 'playwright'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const [id='ahora',html='docs/Liza.html',sound]=process.argv.slice(2)
assert.match(id,/^[\w-]+$/)
const ciclo=process.env.LIZA_CICLO||'acero'
assert.match(ciclo,/^[\w-]+$/)
const out='informes/liza/'+ciclo+'/'
fs.mkdirSync(out,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--autoplay-policy=no-user-gesture-required']})
const p=await b.newPage({offline:true})
try{
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto(pathToFileURL(html).href+'#quieto')
 await p.waitForFunction(()=>window.LISTO,null,{timeout:120000})
 const data=await p.evaluate(async()=>{
   const wait=t=>new Promise(r=>setTimeout(r,t))
   const video=Cam.video,device={};Object.defineProperty(navigator,'mediaDevices',{value:device,configurable:true})
   const ok={},check=(k,x)=>ok[k]=!!x
   Cam.video={readyState:0,play:async()=>{}}
   const stream=()=>{let t={readyState:'live',stop(){this.readyState='ended'}}
     return {t,getTracks:()=>[t],getVideoTracks:()=>[t]}}
   const a=stream(),c=stream()
   device.getUserMedia=async()=>{throw new DOMException('test','NotAllowedError')}
   try{await Cam.open()}catch(e){check('denegado',/bloqueada/.test(e.message))}
   device.getUserMedia=async()=>a
   const open=Cam.open();Cam.stop();await open
   check('salida',!Cam.video.srcObject&&a.t.readyState==='ended')
   Cam.stop()
   if('epoch' in Cam){
     const d=stream();device.getUserMedia=async()=>d
     Cam.video.play=async()=>{throw Error('error de video')}
     await Cam.open().catch(()=>{})
     check('errorVideo',!Cam.video.srcObject&&d.t.readyState==='ended')
     Cam.video.play=async()=>{}
     Cam.video.srcObject=a;Cam.ready=true;Cam.vel.set(1,2,0);Cam.seen=true
     device.getUserMedia=async()=>c
     Cam.poll(performance.now())
     check('sinEntrada',!Cam.ready&&!Cam.seen&&!Cam.vel.length())
     await wait(680)
     check('reconexion',Cam.video.srcObject===c&&Cam.ready&&!Cam.rec)
     Cam.vel.set(1,1,0);Cam.tv=5;Cam.vac=false;Cam.seen=true;Cam.poll(980)
     check('oclusion',!Cam.seen&&!Cam.vel.length())
     Cam.stop();check('cierre',c.t.readyState==='ended')
   }
   Cam.video=video
   const result={ok}
   input.mode='mouse';Game.run=START();Game.modo='maestro'
   if(Game.LEC.length===5){
     Game.leccion(2)
     check('leccion',Game.en.force==='alto'&&Game.lec.i===2)
     Game.parada(8,7);const hit={tot:9,kind:'filo'}
     Game.golpe(hit,'pecho',6)
     check('simultaneo',!Game.stats.replicas)
     Combat.time+=.22;Hud.update(.01,Game.pl,Game.en)
     check('aviso',!$('#replica').hidden)
     Game.golpe(hit,'pecho',6);Game.golpe(hit,'pecho',7)
     check('unica',Game.stats.replicas===1&&Game.lec.rep===1)
     Game.parada(8,6);Combat.time+=1.01;Game.golpe(hit,'pecho',6)
     check('fueraDeTiempo',Game.stats.replicas===1)
     Game.obj();check('progreso',Game.lec.fin)
     Game.finLeccion();check('reinicio',Game.lec.i===3&&!Game.stats.replicas&&$('#replica').hidden)
   }
   if(Repe.saltar){
     Game.leccion(2)
     const en=Game.en, pl=Game.pl
     for(let j=0;j<120;j++){
       Game.tick(1/60,j*1000/60)
       if(j===75||j===96)Grab.cruce(en.p[1],j===75?4:15,j===75,false,.5,.5)
     }
     const before=en.p.map(x=>x.toArray()),face={...en.cu.mo}
     Game.pause(true);Repe.abrir('pause')
     $('#rcruce').click();check('saltar',Repe.destacado?.parada&&Repe.detalle&&Repe.f<Repe.ev)
     for(let j=0;j<25;j++)Repe.cuadro(1/60)
     $('#rpin').click()
     const f=Repe.f
     for(let i=0;i<4;i++){$('#rcam').click();Repe.cuadro(.02)}
     check('pausa',f===Repe.f&&Repe.cam===0)
     Repe.salir()
     check('restaura',Game.st==='pause'&&JSON.stringify(face)===JSON.stringify(en.cu.mo)&&JSON.stringify(before)===JSON.stringify(en.p.map(x=>x.toArray())))
     const pad={mapping:'standard',axes:[.8,-.8,.4,.6],buttons:Array.from({length:17},(_,i)=>({value:[6,7].includes(i)?1:0}))}
     Object.defineProperty(navigator,'getGamepads',{value:()=>[pad],configurable:true})
     input.update(.02);check('mando',input.gR&&input.gL&&input.mvx>.5&&input.mvz>.5)
     delete navigator.getGamepads
     Game.pause(false)
     result.guards=[]
     for(const [x,y] of [[0,0],[-.2,.25],[-.14,.45],[-.3,.13],[.1,.4]]){
       let state=777;Math.random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
       Game.leccion(2);input.mx=x;input.my=y
       let start=-1
       for(let j=0;j<540&&Game.lec.i===2;j++){
         Game.tick(1/60,j*1000/60)
         if(Game.stats.parries){
           if(start===-1)start=j
           input.keys.KeyW=true;input.lmb=true;input.my=-.13;input.mx=.03
           if(j-start>55||Game.stats.replicas)break
         }
       }
       result.guards.push([x,y,start,Game.stats.replicas,Game.stats.taken])
       input.keys={};input.lmb=false
     }
   }
   return result
 })
 if(sound){
   const {rate,samples}=await p.evaluate(async()=>{
     const original=AudioNode.prototype.connect,buf=[]
     let proc
     AudioNode.prototype.connect=function(target,...a){
       if(target instanceof AudioDestinationNode&&this instanceof DynamicsCompressorNode){
         proc=this.context.createScriptProcessor(2048,2,1)
         proc.onaudioprocess=e=>{
           const l=e.inputBuffer.getChannelData(0),r=e.inputBuffer.getChannelData(1)
           for(let i=0;i<l.length;i++)buf.push((l[i]+r[i])*.5)
         }
         original.call(this,proc);original.call(proc,target)
       }
       return original.call(this,target,...a)
     }
     Snd.init();AudioNode.prototype.connect=original;await Snd.ctx.resume()
     let x=17;Math.random=()=>((x=Math.imul(x,1664525)+1013904223>>>0)/4294967296)
     Snd.mus.gain.value=Snd.amb.gain.value=0;Snd.oir(camera)
     const pos=camera.position.clone().add(V(0,0,-1))
     for(const [ms,v,wood,s] of [[120,7,false,.24],[650,11,false,.85],[800,9,true,.47],[540,4,false,.6]]){
       await new Promise(r=>setTimeout(r,ms));Snd.clang(v,wood,pos,s,.56)
     }
     await new Promise(r=>setTimeout(r,820));proc.disconnect()
     return {rate:Snd.ctx.sampleRate,samples:buf}
   })
   const n=samples.length,pcm=Buffer.alloc(44+n*2)
   pcm.write('RIFF');pcm.writeUInt32LE(36+2*n,4);pcm.write('WAVEfmt ',8);pcm.writeUInt32LE(16,16)
   pcm.writeUInt16LE(1,20);pcm.writeUInt16LE(1,22);pcm.writeUInt32LE(rate,24);pcm.writeUInt32LE(rate*2,28)
   pcm.writeUInt16LE(2,32);pcm.writeUInt16LE(16,34);pcm.write('data',36);pcm.writeUInt32LE(n*2,40)
   let peak=0,rms=0
   for(let i=0;i<n;i++){const a=samples[i];peak=Math.max(peak,Math.abs(a));rms+=a*a;pcm.writeInt16LE(Math.round(Math.max(-1,Math.min(1,a))*32767),44+i*2)}
   data.sound={rate,n,peak,rms:Math.sqrt(rms/n)}
   fs.writeFileSync(out+id+'.wav',pcm)
   assert.ok(n>rate*2&&peak>.005&&peak<1)
 }
 data.errors=errors
 fs.writeFileSync(out+id+'.json',JSON.stringify(data,null,2)+'\n')
 console.log(id,data)
 assert.deepEqual(errors,[])
 if(id!=='antes')assert.ok(Object.values(data.ok).every(Boolean))
}finally{await b.close()}
