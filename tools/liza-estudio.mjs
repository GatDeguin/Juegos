// node tools/liza-estudio.mjs antes|ahora [html] [solo] · FFMPEG apunta al ejecutable de ffmpeg.
import {chromium} from 'playwright'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'

const [tag,html='docs/Liza.html',mode='todo']=process.argv.slice(2)
assert.match(tag,/^[\w-]+$/)
const ciclo=process.env.LIZA_CICLO||'acero'
assert.match(ciclo,/^[\w-]+$/)
const root='informes/liza/'+ciclo+'/'+tag+'/',tmp='qa/liza-rsi/'+ciclo+'/'+tag+'/'
for(const dir of [root,tmp])fs.mkdirSync(dir,{recursive:true})
const runs=[[0,'manana','armas',0],[1,'lluvia','mandoble',1],[6,'ocaso','armas',2]]
const hash=createHash('sha256').update(fs.readFileSync(html)).digest('hex')
const result={hash,runs,frames:[],series:[],errors:[]}
const save=()=>fs.writeFileSync(root+'medidas.json',JSON.stringify(result,null,2)+'\n')
const browser=await chromium.launch({channel:'chrome',args:['--autoplay-policy=no-user-gesture-required']})
const p=await browser.newPage({offline:true,viewport:{width:1280,height:720}})
p.on('pageerror',e=>result.errors.push(e.message))
p.on('console',m=>{if(m.type()==='error'){result.errors.push(m.text().slice(0,400));console.log(m.text().slice(0,260))}})
try{
 await p.addInitScript(()=>{
   window.seed=n=>{let x=n;Math.random=()=>((x=Math.imul(1664525,x)+1013904223>>>0)/4294967296)}
   seed(323215);window.PERFIL='alto'
 })
 const start=Date.now()
 await p.goto(pathToFileURL(html).href+'#quieto')
 await p.waitForFunction(()=>window.LISTO,null,{timeout:180000})
 result.load=Date.now()-start
 result.gpu=await p.evaluate(()=>{
   Opc.sangre=false;Post.grano=0
   window.duelo=([i,amb,weapon,armor],training=false)=>{
     seed(4100+i)
     Game.run=START();Game.lec=null;Game.modo='torneo'
     input.mode='mouse';input.keys={};input.mx=input.sx=.32;input.my=input.sy=.1;input.lean=input.duck=0
     input.h.set(.2,-.25,.42);input.d.set(.1,.6,.8);input.lmb=input.rmb=false
     Game.st='fight';Game.stop=Game.slow=Game.t=Game.clock=Game.pts=0
     Game.nuevo(RIVALS[i],{...RIVALS[armor].gear},weapon,{amb})
     Game.fv=1;Game.en.zz=1.25;Game.en.set('guardia');Game.en.next=.32;Game.en.colocar()
     Post.golpe=0;Post.foco=0;Post.warm=1;Game.show(null)
     if(training)Game.lec={i:0,fil:0,par:0,pun:0,hit:0,med:0}
     seed(45170+i)
   }
   window.paso=k=>{
     const e=Game.en,p=Game.pl
     if(Game.lec)Game.lec.fil=0
     input.keys={KeyW:Math.hypot(e.x-p.x,e.zz-p.zz)>1.37,KeyA:k%150>122,KeyD:k%165>95&&k%165<110}
     input.mx=.70*Math.sin(k*.098+.4); input.my=-.12+.43*Math.cos(k*.089)
     input.lmb=k%119>61&&k%119<80;input.rmb=k%119>29&&k%119<51
     Game.tick(1/60,Game.clock*1000)
   }
   return Game.gpu
 })
 const still=async(name,ui=false)=>{
   if(ui)await p.screenshot({path:root+name+'.jpg',quality:94})
   else fs.writeFileSync(root+name+'.jpg',Buffer.from(await p.evaluate(()=>{dibujar(1/60);return canvas.toDataURL('image/jpeg',.95).split(',')[1]}),'base64'))
 }
 console.log('Carga',result.load,result.gpu)
 await p.evaluate(()=>{for(let i=0;i<100;i++)Game.tick(1/60,Game.clock*1000);dibujar(1/60)})
 await still('inicio',true)
 if(!['control','diagnostico','galeria'].includes(mode))for(const plan of runs){
   const [i,name]=plan
   await p.evaluate(c=>duelo(c),plan)
   const seq=[]
   const frames=mode==='solo'?8:90
   for(let k=0;k<frames;k++){
     const f=await p.evaluate(k=>{
       for(let j=0;j<2;j++)paso(k*2+j)
       dibujar(1/30)
       return {st:Game.st,guard:Game.en.st,hits:Game.stats.hits,parries:Game.stats.parries,
         tip:Game.pl.blade.t.toArray(),other:Game.en.blade.t.toArray(),head:Game.en.p[3].toArray(),
         jpg:canvas.toDataURL('image/jpeg',.94).split(',')[1]}
     },k)
     const {jpg,...row}=f
     const buf=Buffer.from(jpg,'base64')
     assert.ok(buf.length>12000)
     fs.writeFileSync(tmp+name+k+'.jpg',buf)
     if(k===6||k===31||k===59)fs.writeFileSync(root+name+k+'.jpg',buf)
     seq.push(row)
   }
   result.frames.push({name,seq})
   console.log('Toma',name,seq.at(-1).st,seq.at(-1).hits)
   save()
   if(mode!=='solo')execFileSync(process.env.FFMPEG||'ffmpeg',['-v','error','-y','-framerate','30','-i',tmp+name+'%d.jpg','-threads','3','-c:v','libx264','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart',root+name+'.mp4'])
 }
 if(['control','todo','cine','diagnostico'].includes(mode))for(const plan of runs)for(let trial=0;trial<(mode==='diagnostico'?1:3);trial++){
   const stats=await p.evaluate(async c=>{
     const init=performance.now()
     duelo(c,true)
     const gl=renderer.getContext(),buf=new Uint8Array(4),next=()=>new Promise(r=>requestAnimationFrame(r))
     for(let i=0;i<24;i++){paso(i);dibujar(1/60)}
     gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,buf)
     const ram=()=>performance.memory?.usedJSHeapSize||null
     const heap=ram(),frames=[],cpu=[]
     const ready=performance.now()
     // Chrome puede fechar el primer RAF antes de la llamada bloqueante de calentamiento.
     // Consumir ese sello antiguo antes de iniciar la ventana de 20 s.
     const stale=await next(),delay=performance.now()-stale
     await next()
     let start=await next(),last=start,k=24
     const first=performance.now(),long=[]
     do{
       const now=await next(),t0=performance.now()
       const to=Math.min(1224,24+Math.round((now-start)*.06))
       while(k<to)paso(k++)
       dibujar(1/60)
       if(now-last>75)long.push({index:frames.length,ms:now-last,at:now-start,prevCPU:cpu.at(-1),nextCPU:performance.now()-t0})
       cpu.push(performance.now()-t0);frames.push(now-last);last=now
     }while(last-start<20000)
     const sorted=frames.slice().sort((a,b)=>a-b)
     const q=n=>sorted[Math.floor(n*(sorted.length-1))]
     const avg=a=>a.reduce((x,y)=>x+y,0)/a.length
     return {warmup:ready-init,stale:delay,rafAge:first-start,long,ms:last-start,frames:frames.length,steps:k-24,mode:Game.st,fps:1000/avg(frames),cpu:avg(cpu),
       p50:q(.5),p95:q(.95),p99:q(.99),max:q(1),low:1000/avg(sorted.slice(-Math.ceil(frames.length*.01))),
       over25:frames.filter(x=>x>25).length,ram:[heap,ram()],calls:renderer.info.render.calls,
       triangles:renderer.info.render.triangles,profile:Post.q.nombre,resolution:[canvas.width,canvas.height]}
   },plan)
   console.log('Rendimiento',plan[1],trial+1,stats.fps,stats.p95)
   result.series.push({amb:plan[1],trial,...stats});save()
 }
 if(['galeria','cine'].includes(mode)){
   const series=[
    [6,'ocaso','armas',2,'coraza'],[1,'lluvia','mandoble',1,'bruna'],
    [0,'manana','armas',0,'tome'],[2,'niebla','armas',2,'niebla'],
    [4,'noche','armas',2,'noche'],[3,'nublado','armas',2,'nublado'],[5,'nieve','armas',2,'nieve']
   ]
   result.sesiones=[]
   for(const plan of series){
     const name=plan[4]
     const state=await p.evaluate(c=>{
       duelo(c)
       for(let j=0;j<14;j++)paso(j)
       for(let j=0;j<3;j++)dibujar(1/60)
       const gl=renderer.getContext()
       const e=Game.en,extra={}
       if(e.dosManos()){
         const a=e.blade.h.clone().project(camera),b=e.blade.t.clone().project(camera)
         const h=e.p[3].clone().project(camera)
         for(const v of [a,b,h])v.set(v.x*640,v.y*360,0)
         const d=b.sub(a),v=h.sub(a)
         const t=Math.min(1,Math.max(0,v.dot(d)/Math.max(.0001,d.lengthSq())))
         extra.separacionCaraPx=v.addScaledVector(d,-t).length()
         extra.agarreCm=100*e.blade.dir(V()).multiplyScalar(e.blade.apoyoIzquierdo()).add(e.blade.h).distanceTo(e.p[6])
         extra.codoCm=100*e.p[5].distanceTo(e.p[1])
       }
       return {name:c[4],...extra,gl:gl.getError(),draws:renderer.info.render.calls,tri:renderer.info.render.triangles,peak:Post.exp}
     },plan)
     console.log('Ambiente',state.name,state.gl,state.draws,state.tri)
     result.sesiones.push(state);save();assert.equal(state.gl,0)
     await still(name)
     if(plan[0]<=2||plan[0]===6){
       await p.evaluate(i=>{
          const e=Game.en, h=e.p[3]
          Game.pl.group.visible=false
          camera.position.copy(h).add(V(i===6?.54:.29,i===6?-.14:.01,1.31))
          camera.lookAt(h.x,h.y-(i===6?.19:.075),h.z)
          camera.fov=i===6?37:23;camera.updateProjectionMatrix()
          Post.fdist=camera.position.distanceTo(h);Post.foco=.375;Post.warm=1
          for(let i=0;i<3;i++)dibujar(1/60)
       },plan[0])
       await still(name+'-detalle')
     }
   }
 }
 assert.deepEqual(result.errors,[])
}finally{save();await browser.close()}
