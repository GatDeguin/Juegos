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
   }
   await p.keyboard.press('Escape')
   await p.waitForSelector('#menu.on')
 }
 assert.deepEqual(errors,[])
 console.log('Aro fuera, dos figuras, instrucciones y limpieza de caseta OK')
}finally{await browser.close()}
