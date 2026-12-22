// Comparar dos builds reales: node tools/liza-rsi.mjs 00 325f6c9 | node tools/liza-rsi.mjs 01
import {chromium} from 'playwright'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {retrato} from './liza-retrato.mjs'
import {calibrar,controlar} from './liza-optica.mjs'
const [label,ref]=process.argv.slice(2)
const {SERIE='normal',VELOCIDAD,PREVIA}=process.env
const trials=SERIE==='cadencia'?9:SERIE==='ajuste'?5:SERIE==='reserva'?7:10
assert.ok(label&&/^[\w-]+$/.test(label),'Indicá un nombre de vuelta nuevo')
const root=process.env.LIZA_QA||'qa/liza-rsi'
const dir=path.join(root,label)
fs.mkdirSync(root,{recursive:true})
fs.mkdirSync(dir)
const html=ref?execFileSync('git',['show',ref+':docs/Liza.html'],{maxBuffer:64<<20}):fs.readFileSync(PREVIA||'docs/Liza.html')
const file=ref?path.join(fs.mkdtempSync(path.join(os.tmpdir(),'liza-rsi-')),'base.html'):(PREVIA||'docs/Liza.html')
if(ref)fs.writeFileSync(file,html)
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
const page=await browser.newPage({viewport:{width:1280,height:720},offline:true})
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,450));errors.push(m.text().slice(0,900))}})
const data={serie:SERIE,velocidad:VELOCIDAD?Number(VELOCIDAD):undefined,sha256:createHash('sha256').update(html).digest('hex'),ref,errors,captures:[],duels:[]}
const save=()=>fs.writeFileSync(dir+'/medidas.json',JSON.stringify(data,null,2)+'\n')
try{
 await page.addInitScript(()=>{
   window.seed=s=>{let x=s;Math.random=()=>((x=Math.imul(1664525,x)+1013904223>>>0)/4294967296)}
   seed(323215);window.PERFIL='alto'
 })
 await page.goto(pathToFileURL(file).href+'#quieto')
 await page.waitForFunction(()=>window.LISTO,null,{timeout:120000})
 data.gpu=await page.evaluate(()=>Game.gpu)
 console.log(data.gpu)
 const setup=()=>page.evaluate(vel=>{
   if(vel)ajusteContacto.velocidad=Number(vel)
   Post.grano=0;Opc.sangre=false
   window.startDuel=(i,s,amb,weap,armor)=>{
     seed(s)
     const run=Game.run=START()
     if(armor!=null)run.gear={...RIVALS[armor].gear}
     input.mode='mouse';input.keys={};input.mx=input.sx=.32;input.my=input.sy=.1;input.lean=input.duck=0
     input.h.set(.2,-.25,.42);input.d.set(.1,.6,.8)
     Game.st='fight';Game.modo='torneo';Game.stop=Game.slow=Game.t=Game.clock=Game.pts=0
     Game.nuevo(RIVALS[i],run.gear,weap||run.weapon,{amb})
     Game.fv=1;Game.en.zz=1.26;Game.en.set('guardia');Game.en.next=.45;Game.en.colocar()
     Post.golpe=0;Post.foco=0;Game.show(null)
   }
   window.tick=n=>{for(let i=0;i<n;i++)Game.tick(1/60,Game.clock*1000)}
 },VELOCIDAD)
 await setup()
 if(SERIE==='retrato'||SERIE==='referencia'){
   data.retrato=await retrato(page,dir,SERIE==='referencia')
   assert.deepEqual(errors,[])
   console.log('Luz',data.retrato.before.mean,data.retrato.winner)
 }else if(SERIE==='control'){
   data.control=await controlar(page)
   assert.deepEqual(errors,[])
   console.log('Control final',data.control.before.coste,data.control.after.coste)
 }else if(SERIE==='optica'){
   data.optica=await calibrar(page)
   assert.deepEqual(errors,[])
   console.log('Resultado óptico',data.optica.winner,data.optica.accepted)
 }else{
 const plans=[
   ['portada',-1],['tome',0,'manana'],['bruna',1,'lluvia','armas',1],
   ['malla',4,'nieve','mandoble',4],['duelo',6,'ocaso','armas',2],
   ['noche',5,'noche','armas',5],['perfil',6,'ocaso','mandoble',6],
   ['rostro',0,'nublado'],['metal',6,'nublado','armas',1]
 ]
 const started=Date.now()
 if(!process.env.SOLO_FISICA)for(const [name,i,amb,weapon,armor] of plans){
   const snap=await page.evaluate(({name,i,amb,weapon,armor})=>{
     if(i<0)tick(110)
     else {
       startDuel(i,7170+i,amb,weapon,armor)
       tick(25)
       if(name==='perfil'){
         tick(52);Repe.abrir(null);Repe.pin=true;Repe.f=Math.min(59,Grab.n-2);Repe.cuadro(1/60)
       }
       if(name==='rostro'||name==='metal'){
         Game.pl.group.visible=false;const q=Game.en.p[3]
         camera.position.copy(q).add(V(.32,.025,.85))
         camera.fov=name==='metal'?36:23;camera.updateProjectionMatrix()
         camera.lookAt(q.x,q.y-.04,q.z)
         Post.foco=.65;Post.fdist=camera.position.distanceTo(q)
       }
     }
     Post.warm=1;dibujar(1/60);dibujar(1/60)
     return {name,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,src:canvas.toDataURL('image/jpeg',.96).split(',')[1]}
   },{name,i,amb,weapon,armor})
   const {src,...rest}=snap
   assert.ok(src.length>16000,'Captura vacía: '+name)
   fs.writeFileSync(dir+'/'+name+'.jpg',Buffer.from(src,'base64'))
   rest.ms=Date.now()-started;data.captures.push(rest);console.log(name,rest.calls,rest.ms);save()
 }
 if(!process.env.SOLO_FISICA){
   data.render=await page.evaluate(()=>{
     startDuel(6,7373,'ocaso','armas',2)
     const gl=renderer.getContext(),a=new Uint8Array(4)
     const batch=n=>{
       const begin=performance.now()
       for(let k=0;k<n;k++){tick(1);dibujar(1/60)}
       gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,a)
       return (performance.now()-begin)/n
     }
     batch(8)
     const ms=[batch(16),batch(16),batch(16)]
     return {ms,median:[...ms].sort((a,b)=>a-b)[1],width:canvas.width,height:canvas.height}
   })
   console.log('Render',data.render); save()
 }
 if(!process.env.SOLO_FOTOS&&!process.env.SOLO_FISICA){
   await page.reload()
   await page.waitForFunction(()=>window.LISTO,null,{timeout:120000})
   await setup()
 }
 if(!process.env.SOLO_FOTOS)for(let i=0;i<trials;i++){
  const row=await page.evaluate(({i,serie})=>{
   const rate=[30,60,120][i%3]
   if(serie==='cadencia')i=Math.floor(i/3)+1
   const index=[0,1,2,3,4,5,6,0,4,6][i],seedValue=(serie==="reserva"?8314:serie==="ajuste"?5030:1920)+i
   startDuel(index,seedValue,null,['armas','mellada','mandoble'][i%3],i%7)
   const hz=serie==='cadencia'?rate:serie==='reserva'?[30,45,75,90,120,50,60][i]:60
   const p=Game.pl,en=Game.en,dt=1/hz,frames=[]
   // Separar el generador de la física del número de UUID consumidos por la geometría.
   seed(seedValue+13949)
   let last=0
   for(let k=0;k<hz*5&&Game.st==='fight';k++){
     const t=k*dt,f60=Math.floor(t*60+1e-7)
     input.keys={KeyW:Math.hypot(en.x-p.x,en.zz-p.zz)>1.22,KeyA:f60%126>94,KeyE:f60%182>130,KeyC:i%3===0&&f60%126>92}
     input.mx=i===7?.55:Math.sin(t*(7+i%3))*.8
     input.my=-.28+.38*Math.sin(t*4+i)
     input.rmb=i%2===0&&f60%115>74
     input.lmb=f60%81>=22&&f60%81<47
     Game.tick(dt,Game.clock*1000)
     if(Grab.n>last){
       last=Grab.n
       frames.push({h:p.blade.h.clone(),tip:p.blade.t.clone(),eh:en.blade.h.clone(),et:en.blade.t.clone(),elbow:p.pa[8].clone(),eye:p.eye.clone()})
     }
   }
   const av=new Avatar(p.gear,p.blade.id)
   const m={seed:seedValue,rival:index,hz,n:Grab.n,hits:Game.stats.hits,taken:Game.stats.taken,parries:Game.stats.parries,
     deep:0,mine:0,theirs:0,maxDepth:0,near:0,error2:0,timing:0,drift:0,elbow:0,repeat:0,eye:0}
   const segment=(a,b,u,v)=>{
     // Medición independiente del detector del juego, minimización convexa sobre el filo.
     const w=V().subVectors(v,u),vv=w.lengthSq(),pt=V(),c=V()
     const dist=s=>{pt.copy(a).lerp(b,s);const t=clamp(c.subVectors(pt,u).dot(w)/vv,0,1);return c.copy(u).addScaledVector(w,t).distanceToSquared(pt)}
     let l=.12,r=1
     for(let k=0;k<18;k++){let t=(r-l)/3;if(dist(l+t)<dist(r-t))r-=t;else l+=t}
     return Math.sqrt(dist((l+r)/2))
   }
   const read=j=>{
     Grab.leer(j,en,av);av.poner(dt,en)
     return av.e.p.map(q=>q.clone())
   }
   const poses=[]
   for(let j=0;j<Grab.n;j++){
     const q=read(j),f=frames[j],body=en.p
     poses.push(q)
     const inTorso=(w,o)=>.165-segment(w[9],w[16],o[0],o[1])
     const blade=av.e.blade, handle=blade.model.position
     const a=inTorso(blade.h===q[9]?q:{9:blade.h,16:blade.t},body),b=en.armed?inTorso(body,q):0
     m.deep+=Math.max(a,b)>.03?1:0;m.mine+=a>.03?1:0;m.theirs+=b>.03?1:0
     m.maxDepth=Math.max(m.maxDepth,a,b)
     m.error2+=Math.max(0,a)**2+Math.max(0,b)**2
     m.near+=Math.max(a,b)>-.025?1:0
     m.drift=Math.max(m.drift,handle.distanceTo(f.h),blade.h.distanceTo(f.h),blade.t.distanceTo(f.tip),body[9].distanceTo(f.eh),body[16].distanceTo(f.et))
     m.elbow+=q[8].distanceTo(f.elbow)/Grab.n;m.eye+=q[3].distanceTo(f.eye)/Grab.n
     en.armed=en._ea
   }
   for(let j=Grab.n-1;j>=0;j-=13){
     const q=read(j)
     for(let k=0;k<17;k++)m.repeat=Math.max(m.repeat,q[k].distanceTo(poses[j][k]))
     en.armed=en._ea
   }
   if(Grab.frame) {
     for(let j=0;j<Grab.n-1;j+=7) m.timing=Math.max(m.timing,Math.abs(Grab.frame(Grab.tiempo(j+.37))-(j+.37)))
   }
   av.dispose()
   return m
  },{i,serie:SERIE})
  assert.ok(row.n>0&&Object.values(row).every(Number.isFinite))
  data.duels.push(row);console.log(i,row.n,row.mine,row.theirs,row.repeat.toFixed(3));save()
 }
 if(data.duels.length){
   const sum=k=>data.duels.reduce((n,x)=>n+x[k],0),max=k=>Math.max(...data.duels.map(x=>x[k]))
   data.total={frames:sum('n'),deep:sum('deep'),mine:sum('mine'),theirs:sum('theirs'),maxDepth:max('maxDepth'),drift:max('drift'),repeat:max('repeat'),elbow:sum('elbow')/trials,eye:sum('eye')/trials,near:sum('near'),rms:Math.sqrt(sum('error2')/sum('n')),timing:max('timing'),hits:sum('hits'),taken:sum('taken'),parries:sum('parries')}
   console.log(data.total)
 }
 assert.deepEqual(errors,[])
 }
}finally{save();await browser.close();if(ref)fs.unlinkSync(file)}
