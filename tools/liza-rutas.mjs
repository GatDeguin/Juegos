// Chrome sin red. Se fuerzan los desenlaces para verificar las rutas sin confundirlos con victorias jugadas.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
const ciclo=process.env.LIZA_CICLO||'acero'
assert.match(ciclo,/^[\w-]+$/)
const dir='informes/liza/'+ciclo+'/'
fs.mkdirSync(dir,{recursive:true})
fs.mkdirSync('qa/liza-rsi/'+ciclo,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--autoplay-policy=no-user-gesture-required']})
const p=await b.newPage({offline:true,viewport:{width:390,height:844},hasTouch:true})
const data={errors:[],cases:[],files:{}}
p.setDefaultTimeout(120000)
p.on('pageerror',e=>{data.errors.push(e.message);console.error(e.message)})
p.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,280));data.errors.push(m.text().slice(0,300))}})
const test=(name,ok)=>{assert.ok(ok,name);data.cases.push(name);console.log(name)}
const save=()=>fs.writeFileSync(dir+'rutas.json',JSON.stringify(data,null,2)+'\n')
try{
 await p.goto(pathToFileURL('Liza-Offline.html').href+'#quieto')
 await p.waitForFunction(()=>window.LISTO)
 const tap=s=>p.tap(s)
 await tap('[data-modo=maestro]');await p.selectOption('#leccion','2')
 await tap('[data-mode=mouse]')
 test('inicio táctil',await p.evaluate(()=>Game.lec.i===2&&!$('#touch').hidden&&document.documentElement.scrollWidth<=innerWidth))
 test('avanzar y estocada',await p.evaluate(()=>{
   const buttons=[$('#tstep'),$('#tthrust')]
   for(const e of buttons)e.dispatchEvent(new PointerEvent('pointerdown',{pointerType:'touch'}))
   for(let i=0;i<18;i++)Game.tick(1/60,performance.now())
   const ok=input.mvz>0&&input.th>.5
   for(const e of buttons)e.dispatchEvent(new PointerEvent('pointercancel'))
   return ok&&!input.paso&&!input.lmb
 }))
 await tap('#tpause')
 test('pausa táctil',await p.evaluate(()=>Game.st==='pause'))
 await tap('#quit')
 await p.setViewportSize({width:844,height:390})
 await tap('[data-modo=turnos]')
 await p.evaluate(()=>document.querySelectorAll('#nombres input').forEach(e=>e.value=''))
 await tap('#tstart')
 test('nombres faltantes',await p.isVisible('#terr'))
 await p.locator('#nombres input').first().fill('Juana')
 await p.locator('#nombres input').nth(1).fill('Pedro')
 await tap('#tstart');await tap('[data-mode=mouse]')
 for(let i=0;i<6;i++){
   await tap('#tgo')
   await p.evaluate(i=>{Game.end(i%2===0);Game.after()},i)
 }
 test('3 rondas de a dos',await p.evaluate(()=>Game.fin&&Game.tur.j[0].g===3))
 await p.setViewportSize({width:1280,height:720})
 const res=await p.evaluate(()=>{
   Game.menu();Game.elegir('caer');Game.pick('mouse');Game.end(true);Game.after()
   const wave=Game.ola===1;Game.end(false);Game.after()
   const dead=Game.st==='dead';$('#rematch').click()
   const again=Game.ola===0
   Game.menu();Game.elegir('torneo');Game.pick('mouse')
   const rivals=[]
   for(let i=0;i<TOUR.length;i++){
     rivals.push(Game.en.spec.name)
     Game.end(true);Game.after()
     if(Game.st==='champ')break
     $('#loot button.row').click()
   }
   const champ=Game.st==='champ'
   Game.menu()
   const sceneNames=Object.keys(AMBIENTES)
   for(const name of sceneNames)Mundo.ambiente(name)
   const c=document.createElement('canvas');c.width=160;c.height=120
   const g=c.getContext('2d'),v=Cam.video;Cam.video=c;Cam.mode='color';Cam.reset()
   g.fillStyle='#333';g.fillRect(0,0,160,120);g.fillStyle='#fb2d18';g.fillRect(75,28,10,65)
   const t=performance.now(),key=Cam.sample()
   const tracked=Cam.doColor(1/30)&&Cam.blob.long
   Cam.setNeutral(Cam.raw)
   const cal=Number.isFinite(Cam.cal.q.w)
   for(let i=0;i<100;i++)Cam.doColor(1/30)
   const ms=(performance.now()-t)/101
   g.fillStyle='#333';g.fillRect(0,0,160,120)
   const absent=!Cam.doColor(1/30)
   Cam.video=v;Cam.stop()
   return {wave,dead,again,rivals,champ,sceneNames,key,tracked,cal,absent,ms}
 })
 data.routes=res;save()
 test('supervivencia, derrota, revancha',res.wave&&res.dead&&res.again)
 test('13 rivales, botín y campeonato',new Set(res.rivals).size===13&&res.rivals.at(-1)==='La Condestable'&&res.champ)
 test('objeto simulado, calibración y pérdida',res.key&&res.tracked&&res.cal&&res.absent)
 test('siete climas',res.sceneNames.length>=7)
 await p.evaluate(()=>{Game.menu();Game.elegir('maestro');$('#leccion').value='2';Game.pick('mouse')
   let seed=777;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
   Game.leccion(2);input.mx=-.2;input.my=.25
   for(let i=0;i<540&&!Game.stats.parries;i++)Game.tick(1/60,performance.now())
 })
 data.profiles=[]
 for(const k of ['eco','medio','ultra','alto']){
   const stats=await p.evaluate(k=>{
     perfil(k);dibujar(1/60);dibujar(1/60)
     const gl=renderer.getContext()
     return [k,canvas.width,canvas.height,gl.getError(),Game.stats.parries,Grab.n]
   },k)
   console.log(stats);data.profiles.push(stats);save()
 }
 test('cuatro perfiles gráficos',data.profiles.every(x=>x[1]>0&&x[2]>0&&!x[3]))
 await p.screenshot({path:dir+'leccion.jpg',quality:95})
 await p.evaluate(()=>Game.pause(true))
 await tap('#prepe')
 test('cruce real en repetición',await p.isVisible('#rcruce'))
 await tap('#rcruce')
 await p.evaluate(()=>{Repe.f=Repe.ev;Repe.pin=true;Repe.cuadro(0);dibujar(0);dibujar(0)})
 await p.screenshot({path:dir+'cruce.jpg',quality:95})
 const download=async(type,start)=>{
   const pending=p.waitForEvent('download')
   await start()
   const dl=await pending, file='qa/liza-rsi/'+ciclo+'/'+dl.suggestedFilename()
   await dl.saveAs(file)
   data.files[type]={file,size:fs.statSync(file).size}
   test(type,data.files[type].size>5000)
 }
 await tap('#rfoto')
 await download('foto',()=>tap('#fsave'))
 await tap('#fexit')
 await download('video',async()=>{
   await tap('#rrec')
   await p.evaluate(async()=>{
     for(let i=0;i<36&&Repe.rec;i++){Repe.cuadro(1/30);dibujar(1/30);await new Promise(r=>setTimeout(r,24))}
     if(Repe.rec)Repe.parar()
   })
 })
 await tap('#rexit');await tap('#quit')
 test('salida',await p.isVisible('#menu'))
 assert.deepEqual(data.errors,[])
}finally{save();await b.close()}
