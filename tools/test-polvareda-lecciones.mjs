// Ejercicios mediante la misma cola de KeyboardEvent del jugador, sin
// modificar pose, moto, aciertos ni pasos del ejercicio. Reloj acelerado.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage({viewport:{width:1280,height:720},offline:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.addInitScript(()=>{
   window.__MANUAL=true
   localStorage.setItem('polvareda.op',JSON.stringify({dif:'cachorro',calidad:'alto'}))
 })
 await page.goto(pathToFileURL(process.env.FILE||'Polvareda.html').href)
 await page.locator('#carga').waitFor({state:'detached',timeout:60000})
 await page.click('[data-v=gestos]')
 await page.click('[data-v=escuela]')
 await page.waitForSelector('[data-p=juego]')
 for(let k=0;k<8;k++){
   const r=await page.evaluate(n=>{
     const A=APP,J=A.J,m=J.yo.m
     const key=(code,abajo)=>{
       if(!!A.C.k[code]!==abajo)document.body.dispatchEvent(new KeyboardEvent(abajo?'keydown':'keyup',{code,bubbles:true}))
     }
     const inicio=J.tC
     const intentos=J.eventos.length
     for(let i=0;i<90*60&&A.esq===n;i++){
       const u=(m.s+J.p.L)%J.p.L
       const a=J.p.saltos.find(x=>x.lip>=u-1&&x.lip<u+8)
       key('ArrowUp',n!==2)
       key('ArrowLeft',n===1&&i<34)
       key('ArrowRight',n===1&&i>=34&&i<82)
       key('ArrowDown',n===2)
       key('Space',n===3&&!!a&&a.lip-u>.98)
       key('KeyE',n===5&&!!m.aire&&m.pred?.t>.28)
       key('Digit1',n===6&&!!m.aire&&m.pred?.t>.37)
       key('KeyF',n===7&&!!m.aire&&m.pred?.t>.32&&Math.abs(m.flipA)<5.85)
       A.navegar()
       J.inp=A.C.leer(1/60,m,J.fase==='gatera')
       J.avanzar(1/60)
       A.hud(1/60)
     }
     const resumen={n:A.esq,t:+(J.tC-inicio).toFixed(2),s:Math.round(m.s),eventos:J.eventos.slice(intentos).filter(e=>e.t==='salto'||e.t==='caida').slice(-5).map(e=>[e.d.q||e.d.cal,+e.d.whip?.toFixed(1),e.d.giros,e.d.trucos])}
     for(const code of Object.keys(A.C.k))key(code,false)
     A.lazo(A.ta+1000/60)
     return resumen
   },k)
   console.log('Lección',k+1,JSON.stringify(r))
   assert.equal(r.n,k+1)
   await page.waitForFunction(j=>j===8?APP.esq===-1:document.querySelector('#lec i').textContent.startsWith((j+1)+' de'),k+1,{timeout:3000})
 }
 assert.deepEqual(errors,[])
 console.log('Escuela 8/8 completada')
}finally{await browser.close()}