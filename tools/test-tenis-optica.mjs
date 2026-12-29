// Comparación local de dos ediciones portátiles. Ejemplo:
// node tools/test-tenis-optica.mjs Tenis-Offline.html despues
// TENIS_MEDIR=1 agrega treinta cuadros por cámara, con una lectura síncrona
// de un píxel para contabilizar la espera de la GPU.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const [file='Tenis-Offline.html',tag='despues']=process.argv.slice(2)
assert.match(tag,/^[a-z0-9-]+$/i)
const dir='qa/tenis-optica/'+tag
mkdirSync(dir,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await b.newPage({offline:true,viewport:{width:1280,height:720},reducedMotion:'no-preference'})
 p.setDefaultTimeout(120000)
 const errors=[],report=[]
 p.on('pageerror',e=>{console.log(e.stack.slice(0,420));errors.push(e.message)})
 p.on('console',m=>{if(m.type()==='error'||/GL_INVALID|WebGL: INVALID/.test(m.text())){
   console.log(m.text().slice(-640));errors.push(m.text().slice(-640))
 }})
 await p.addInitScript(()=>{
   window.seed=n=>{Math.random=()=>((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296)}
   seed(147)
 })
 await p.goto(pathToFileURL(resolve(file)).href+'#qa')
 await p.waitForFunction(()=>window.__tenis?.hdr&&!document.querySelector('#load'))
 report.push(await p.evaluate(async()=>{
   const t=__tenis;t.stop()
   await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
   const gl=t.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info')
   return {gpu:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),
     marks:performance.getEntriesByType('mark').map(x=>[x.name,Math.round(x.startTime)])}
 }))
 const snap=name=>p.screenshot({path:dir+'/'+name+'.png'})
 const choose=(k,v)=>p.evaluate(([k,v])=>{
   const btn=document.querySelector('.seg[data-k="'+k+'"] button[data-v="'+v+'"]')
   if(__tenis.S[k]!==v)btn.click()
 },[k,v])
 await choose('wind','sin');await choose('replays','0')
 const clean=await p.addStyleTag({content:'body > :not(#gl){visibility:hidden!important}'})
 const scenes=[['costa','bahia','dia','duro','medio',.7],['sur','ciudad','noche','duro','alto',.966],
   ['andes','andes','tarde','arcilla','alto',.84],['central','central','dia','pasto','bajo',.7]]
 for(const [name,venue,tod,surface,gfx,exposure] of scenes){
   if(process.env.TENIS_SEDE&&!process.env.TENIS_SEDE.split(',').includes(name))continue
   for(const [k,v] of Object.entries({venue,tod,surface,gfx}))await choose(k,v)
   await p.waitForFunction(()=>__tenis.hdr&&document.querySelector('#skyMsg').classList.contains('hide'))
   const result=await p.evaluate(exposure=>{
     const t=__tenis,{S}=t
     seed(37)
     Object.assign(S,{voice:false,gt:0,follow:false,rs:1,dbgCam:null,assist:false})
     t.renderer.setPixelRatio(1);t.renderer.setSize(innerWidth,innerHeight,false)
     t.startMatch();t.mouse.x=745;t.mouse.y=395;t.tick(90)
     S.wantHit=0;t.tick(124,1/240)
     let clock=1000
     window.paint=(follow=false,camera=null)=>{
       S.follow=follow;S.paused=true;S.snap=2;S.dbgCam=camera
       t.renderer.toneMappingExposure=exposure
       t.frame(clock+=1000/60);S.paused=false
     }
     paint();paint();paint()
     const ball=t.ball
     return {t:S.gt,phase:S.phase,ball:[ball.x,ball.y,ball.z],exposure:t.renderer.toneMappingExposure,
       venue:S.venue,tod:S.tod,surface:S.surface,gfx:S.gfx,ratio:t.renderer.getPixelRatio(),
       visible:t.scene.children.filter(o=>o.name.startsWith('Sede ·')&&o.visible).length}
   },exposure)
   assert.equal(result.phase,'serve');assert.equal(result.visible,1)
   assert.equal(result.ratio,1);assert.equal(result.venue,venue);assert.equal(result.gfx,gfx)
   await snap(name+'-pov')
   await p.evaluate(()=>paint(true));await snap(name+'-juego')
   if(name==='sur') {
     await p.evaluate(()=>paint(false,{p:[3.2,.49,5.5],l:[-.6,1,-10],fov:36}))
     await snap(name+'-red')
   }
   if(process.env.TENIS_MEDIR&&['costa','sur'].includes(name)){
     result.ms=await p.evaluate(async()=>{
       const t=__tenis,gl=t.renderer.getContext(),pixel=new Uint8Array(4),a=[]
       for(let i=0;i<35;i++){
         await new Promise(requestAnimationFrame)
         const start=performance.now()
         paint()
         gl.readPixels(1,1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
         if(i>=5)a.push(performance.now()-start)
       }
       const sorted=a.slice().sort((x,y)=>x-y)
       return {p50:sorted[14],p95:sorted[28],p99:sorted[29],frames:a}
     })
   }
   result.impact=await p.evaluate(()=>{
     const t=__tenis
     // La creación de objetos del motor también consume números aleatorios
     // para sus UUID. Aislar el error de puntería de los pases de render.
     seed(906)
     t.S.wantHit=0;t.tick(1,0);t.tick(14,1/240);paint()
     const {ball:b,S}=t
     const impact={speed:S.radarSpeed,phase:S.phase}
     let bounced=false
     for(let j=0;j<220&&S.phase==='rally';j++){
       t.tick(1,1/240)
       if(b.bounces>0){bounced=true;break}
     }
     if(bounced)t.tick(9,1/240)
     paint(true)
     return {...impact,bounced,end:[b.x,b.y,b.z]}
   })
   assert.equal(result.impact.phase,'rally')
   assert.ok(result.impact.speed>40)
   assert.equal(result.impact.bounced,true)
   await snap(name+'-bote')
   if(name==='andes')await p.evaluate(()=>{
     const {ball:b}=__tenis
     paint(false,{p:[b.x-2.1,.3,b.z+1.25],l:[b.x,.16,b.z+.6],fov:23})
   }).then(()=>snap('arcilla'))
   report.push(result)
   console.log(name,result.impact,result.ms?.p50,result.ms?.p95)
   writeFileSync(dir+'/control.json',JSON.stringify(report,null,2))
 }
 if(!process.env.TENIS_SEDE){
 await clean.evaluate(e=>e.remove())
 await choose('mode','vs');await choose('gfx','medio');await choose('surface','duro')
 await p.waitForFunction(()=>__tenis.hdr&&document.querySelector('#skyMsg').classList.contains('hide'))
 await p.evaluate(()=>{__tenis.startMatch();__tenis.tick(90);paint()})
 await snap('dobles')
 assert.equal(await p.evaluate(()=>__tenis._t.humans.length),2)
 }
 assert.deepEqual(errors,[])
 console.log(process.env.TENIS_SEDE||'Cuatro sedes y pantalla dividida','· saque, cámaras y shaders OK')
}finally{await b.close()}
