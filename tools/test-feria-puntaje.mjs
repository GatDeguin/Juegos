import {readFileSync} from 'node:fs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'

// Sólo el documento de prueba expone las entidades y el callback de Rapier.
// Los dos contactos usan la misma identidad de pelota. No se infiere de ello
// la trayectoria que siguió el tiro de la partida observada.
const input=readFileSync(process.argv[2]||'Feria-Nocturna-Offline.html','utf8')
const html=input.replace('window.__live=!0',`window.prueba={G,q,
  get aros(){return MB},get blancos(){return LC},get mundo(){return og}
};window.__live=!0`)
assert.ok(html.includes('window.prueba={G,q'))
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:960,height:540}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.setDefaultTimeout(150000)
 await p.addInitScript(()=>{
   navigator.mediaDevices.getUserMedia=()=>Promise.reject(new Error('Sin webcam'))
   window.etapas=[]
   new MutationObserver(()=>{
     const e=document.getElementById('preparacion')
     if(e&&etapas.at(-1)!==e.value)etapas.push(e.value)
   }).observe(document,{childList:true,subtree:true,attributes:true})
 })
 await p.route('**/*',r=>r.request().isNavigationRequest()?
   r.fulfill({body:html,contentType:'text/html; charset=utf-8'}):r.abort())
 await p.goto('https://feria.invalid/')
 await p.waitForFunction(()=>window.__live)
 const inicio=await p.evaluate(()=>[Math.round(performance.now()),etapas])
 console.log('Primer cuadro en ms y etapas',inicio)
 assert.deepEqual(inicio[1],[0,1,2,3,4,5,6])
 await p.waitForFunction(()=>+getComputedStyle(document.querySelector('#loading')).opacity===0)
 for(const i of [0,1,5]){
   await p.locator('#cards .card').nth(i).click()
   await p.waitForSelector('#hud.on:not(.preparando)')
   assert.match(await p.innerText('#hhelp'),/Mantené.*apuntá.*soltá/)
   assert.equal(await p.locator('#tickets span').count(),0)
   if(i===0){
     await p.evaluate(()=>{
       const {aros,q,G}=prueba,obj=aros.o.makeMesh()
       obj.position.set(.22,-1.2,-2.3)
       q.scene.add(obj)
       aros.o.launch(obj,new G.Vector3(0,-1,0))
     })
     await p.waitForSelector('#tickets .intento')
     assert.equal(await p.innerText('#tickets'),'Fuera')
   }else if(i===1){
     const data=await p.evaluate(()=>{
       const {blancos,mundo,q}=prueba,bola={k:'ball'}
       const pato=blancos.find(v=>v.K.pts===20),estrella=blancos.find(v=>v.K.pts===50)
       pato.state=estrella.state='up'
       mundo.onCollide(bola,pato.tag)
       mundo.onCollide(pato.tag,bola)
       mundo.onCollide(estrella.tag,bola)
       q.entradas.update()
       return {total:q.score,tickets:[...document.querySelectorAll('#tickets span')].map(el=>[el.textContent,el.style.transform])}
     })
     assert.equal(data.total,70)
     assert.deepEqual(data.tickets.map(t=>t[0]),['+20','+50'])
     assert.ok(data.tickets.every(t=>t[1].includes('translate3d')))
     assert.notEqual(data.tickets[0][1],data.tickets[1][1])
     console.log('Dianas',data)
     // El tablero y la mira ocupan espacio real. Los puntos tienen que
     // poder leerse incluso con dos contactos sobre el centro de la mira.
     for(const [width,height] of [[390,844],[844,390],[960,540]]){
       await p.setViewportSize({width,height})
       await p.mouse.move(width*.5,height*.5)
       await p.waitForTimeout(1350)
       const {centros,ok}=await p.evaluate(()=>{
         const {q,G,blancos}=prueba
         const centros=blancos.map(t=>t.pivot.position.clone().project(q.camera).x)
         const centro=new G.Vector3(0,0,.5).unproject(q.camera)
         q.entradas.reset()
         for(const txt of ['+20','+50'])q.entradas.ticket(txt,centro)
         q.entradas.update()
         const rects=['#cursor','#hmenu','#hud .plate','#hud .score','#tickets span'].flatMap(s=>Array.from(document.querySelectorAll(s),e=>e.getBoundingClientRect()))
         const ok=rects.slice(-2).every((r,i)=>r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth&&
           rects.slice(0,rects.length-2+i).every(z=>r.right<=z.left||r.left>=z.right||r.bottom<=z.top||r.top>=z.bottom))
         return {centros,ok}
       })
       assert.equal(centros.length,15)
       assert.ok(centros.every(x=>Math.abs(x)<.92),'Fuera de encuadre '+width)
       assert.ok(ok,'Premio tapado a '+width)
     }
     await p.evaluate(()=>document.body.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerType:'touch'})))
     await p.waitForFunction(()=>document.querySelector('#hhelp').textContent.includes('dedo'))
     await p.evaluate(()=>document.body.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerType:'mouse'})))
     await p.waitForFunction(()=>document.querySelector('#hhelp').textContent.includes('mouse'))
   }
   await p.keyboard.press('Escape')
   await p.waitForSelector('#menu.on')
 }
 assert.deepEqual(errors,[])
 console.log('Aro fuera, dos figuras, instrucciones y limpieza de caseta OK')
}finally{await browser.close()}
