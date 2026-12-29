// Muestra lateral de CPU con poses a 240 Hz. Para los golpes se fija
// la pelota entrante y el destino del rival, sin inyectar la pose ni el impacto.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
// Para alinear las fotos al subpaso, pasar como cuarto argumento la etiqueta
// de una toma previa. Se verifica el contacto observado al terminar la nueva.
const [file='Tenis-Offline.html',tag='nuevo',cases='saque,derecha,reves',prior]=process.argv.slice(2)
assert.match(tag,/^[a-z0-9-]+$/i)
if(prior)assert.match(prior,/^[a-z0-9-]+$/i)
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:640,height:480},offline:true,reducedMotion:'no-preference'})
 const errors=[]
 p.setDefaultTimeout(120000)
 p.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-300))})
 await p.addInitScript(()=>{window.seed=i=>{Math.random=()=>((i=Math.imul(i,1664525)+1013904223>>>0)/4294967296)};seed(769)})
 await p.goto(pathToFileURL(resolve(file)).href+'#qa')
 await p.waitForFunction(()=>window.__tenis?.hdr&&!document.querySelector('#load'))
 await p.evaluate(async()=>{
  const t=__tenis;t.stop()
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
  for(const [k,v] of Object.entries({wind:'sin',surface:'arcilla',venue:'andes',tod:'dia',gfx:'medio'}))
    if(t.S[k]!==v)document.querySelector('.seg[data-k="'+k+'"] button[data-v="'+v+'"]').click()
 })
 await p.waitForFunction(()=>__tenis.hdr&&document.querySelector('#skyMsg').classList.contains('hide'))
 await p.addStyleTag({content:'body > :not(#gl){visibility:hidden!important}'})
 for(const name of cases.split(',')){
  const dir='qa/tenis-tecnica/'+tag+'/'+name
  mkdirSync(dir,{recursive:true})
  const sync=prior?JSON.parse(readFileSync('qa/tenis-tecnica/'+prior+'/'+name+'/motion.json')).sample.findIndex(q=>q.strike):null
  const state=await p.evaluate(({name,sync})=>{
   const t=__tenis,{S,ball:b}=t
   seed(37);Object.assign(S,{mode:'single',input:'mouse',voice:false,gt:0,rs:1,assist:false,replays:false,diff:'normal'})
   t.startMatch();t.renderer.setPixelRatio(1)
   const h=t.players[0],op=t.players[1],serve=name==='saque'
   Object.assign(op,{hand:'right',hs:-1,x:0,z:-12.23,tx:0,serveAt:50})
   Object.assign(S,{srv:op,srvX:0,phase:'serve'})
   t.tick(75)
   let n=0,hit
   if(serve){
    op.serveAt=S.gt-.01;t.tick(1,1/240)
    hit=Math.round(S.toss.hitAt*240)-1
   }else{
    S.phase='rally';S.rally=1
    const x=name==='derecha'?-.73:.73
    const sol=t.solveShot(x,1.25,-.7,x,-7.8,17,121,0,.25)
    Object.assign(b,{x,y:1.25,z:-.7,vx:sol.vx,vy:sol.vy,vz:sol.vz,wx:sol.w.x,wy:sol.w.y,wz:sol.w.z,
     live:true,lastSide:1,hitT:S.gt,serve:false,rolling:false,bounces:0,hitter:h,netHit:false})
    b.stamp++;b.pstamp++
    const path=t.predictPath(2),at=path.find(q=>q.z<=-11.85)
    hit=Math.round(at.t*240)-2
    op.dc={...op.dc,drop:0,away:0,miss:0}
    op.hst=b.stamp;op.pst=b.pstamp;op.reactAt=0
    op.plan={t:S.gt+at.t,x,y:at.y,z:at.z,fore:name==='derecha',miss:false,since:S.gt,
      meet:{t:S.gt+at.t,x,y:at.y,z:at.z}}
   }
   seed(103)
   hit=sync??hit
   const start=hit-128
   const sample=[],r=op.rig,V=t.THREE_V,origin=S.gt
   const world=id=>r.P[r.A.bi[id]].clone().applyMatrix4(r.g.matrixWorld).toArray()
   const draw=()=>{
    t._t.drawPlayer(op,1/240)
    const head=op.racket.position.clone(),dir=new V(0,1,0).applyQuaternion(op.racket.quaternion)
    sample.push({n:n-hit,ball:[b.x,b.y,b.z],head:head.toArray(),dir:dir.toArray(),
      right:world('foot.R'),left:world('foot.L'),hand:world('wrist.R'),free:world('wrist.L'),
      elbow:world('lowerarm01.R'),shoulder:world('upperarm01.R'),other:world('upperarm01.L'),
      strike:op.strike?.type,age:op.strike?S.gt-op.strike.at:null})
   }
   const step=()=>{t.tick(1,1/240);n++;draw()}
   draw()
   window.advance=i=>{
    while(n<start+8*i)step()
    S.paused=true;S.dbgCam=serve?{p:[5,1.48,-14.25],l:[0,1.52,-11.96],fov:36}:
      {p:[name==='derecha'?2:-2,1.39,-6.9],l:[0,1.24,-12],fov:29}
    t.renderer.toneMappingExposure=.72;t.frame(1000+i*1000/30)
    S.paused=false
   }
   window.results=()=>({name,sex:r.sex,origin,hit,sample})
   return {hit,sex:r.sex}
  },{name,sync})
  console.log(name,state)
  if(process.env.TENIS_SOLO_MOVIMIENTO){
   // Revalidar la animación sin regenerar las imágenes de referencia.
   await p.evaluate(()=>{for(let i=0;i<=36;i++)advance(i)})
  }else for(let i=0;i<=36;i++){
    await p.evaluate(i=>advance(i),i)
    await p.screenshot({type:'jpeg',quality:94,path:dir+'/'+String(i).padStart(3,'0')+'.jpg'})
   }
  const data=await p.evaluate(()=>results())
  writeFileSync(dir+'/motion.json',JSON.stringify(data))
  const at=data.sample.find(q=>q.strike)
  console.log('contacto',at?.n,at?.strike,at&&Math.hypot(...at.head.map((a,i)=>a-at.ball[i])))
  assert.ok(at);assert.ok(data.sample.every(q=>q.head.every(Number.isFinite)))
  if(prior)assert.equal(at.n,0)
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
