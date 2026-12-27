// Club La Pared, Temporada vs Nico. Estado local efímero, sin webcam.
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {arcoBandeja,Jugador} from '../src/pique/src/jugador.js'
import {Pelota} from '../src/pique/src/pelota.js'

// La bandeja alineada debe poder superar el hierro. Con menor impulso
// la física debe seguir admitiendo el fallo, sin adjudicar puntos.
for(const z of [2.58,2.65,2.72,2.77,2.84,2.88]){
 for(const pot of [0,-.12]){
  const p=[-.514,0,z],b=new Pelota(),j=new Jugador({},b,()=>{},'riv')
  j.lanza(p,{tipo:'bandeja',ang:arcoBandeja(p),pot,dir:0})
  for(let i=0;i<320;i++)b.paso()
  assert.equal(b.gol,pot?0:2,'z='+z+' pot='+pot)
 }
}
console.log('Bandejas alineadas y cortas, seis alturas de salida.')

const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({offline:true,viewport:{width:960,height:540}}),errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.goto(pathToFileURL(process.argv[2]||'docs/Pique.html').href+'?q=eco')
 await page.waitForFunction(()=>window.PIQUE?.listo,null,{timeout:120000})
 await page.evaluate(async()=>{
   const g=PIQUE
   g.manual=true;g.ctl='kb'
   let seed=457
   const rng=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
   Math.random=rng;g.semilla(rng)
   await g.inicia('club',()=>new g.Tutorial())
   await g.temporada(0)
   if(g.P.rival!=='r8')throw Error('Se esperaba jugar contra Nico')
 })
 await page.keyboard.press('c')
 const muestra=await page.evaluate(()=>{
   const g=PIQUE,c=g.R.cam,p=g.P,j=g.yo,b=g.bolas[0]
   const puntos=[[-2,.3],[.45,-.05],[1.2,.43],[0,0],[.8,-.8],[-.6,-2],[-1,-7],[1.4,7.4]]
   const frustum=v=>c.position.clone().fromArray(v).project(c).toArray()
   return puntos.map(([x,y])=>{
    j.pon(x,y,Math.atan2(-x,y));g.riv.pon(-3.5,-2,0)
    p.agarra(j,b)
    g.avanza(.05);g.pinta(2)
    return {cam:c.position.toArray(),aro:frustum([0,0,3.05]),jugador:frustum(j.a.r.eyes())}
   })
 })
 for(const {cam,aro,jugador} of muestra){
  assert.ok(cam[0]<=-1.95&&Math.abs(cam[1])<7.85,JSON.stringify(cam))
  for(const pt of [aro,jugador])assert.ok(pt.every(v=>Math.abs(v)<=1),JSON.stringify(pt))
 }
 const tablero=await page.evaluate(()=>{
  const g=PIQUE,p=g.P,m=document.querySelector('#marcadorTV')
  const leer=()=>{g.pinta(0);return m.hidden?null:[m.firstChild.textContent,m.lastChild.textContent]}
  p.rel=95.5;p.pa=2;p.pb=4
  const reloj=leer()
  p.oro=1;p.pa=4;p.rel=0
  const oro=leer()
  p.oro=0;p.pa=p.pb=0;p.rel=60
  g.D.aj.marcadorTV=false
  const oculto=leer()
  g.D.aj.marcadorTV=true;g.cam='pov'
  return [reloj,oro,oculto,leer()]
 })
 assert.deepEqual(tablero,[['2 – 4','1:35'],['4 – 4','Próximo gana'],null,null])
 console.log('Tercera persona, '+muestra.length+' encuadres. Reloj, puntos, desempate y visibilidad correctos.')
 await page.evaluate(()=>{
  const g=PIQUE,p=g.P
  p.posesion('riv',true);p.pausa=0;g.yo.pon(-1,0,0);g.pasoUno()
 })
 await page.keyboard.press('e')
 const mensajes=await page.evaluate(()=>{
  const g=PIQUE,p=g.P,b=g.bolas[0],leer=()=>document.querySelector('#msj p').textContent
  g.pasoUno()
  const lejano=leer()
  p.cm=0;g.yo.pon(b.p[0]+.5,b.p[1],0);p.manotea()
  const pronto=leer()
  p.cm=0;g.riv.est='tiro';p.manotea()
  return [lejano,pronto,leer()]
 })
 assert.match(mensajes[0],/Acercate/)
 assert.match(mensajes[1],/primer pique/)
 assert.match(mensajes[2],/Saltá/)
 console.log('Manotazo a distancia, recepción y tiro rival.',mensajes)
 const series=await page.evaluate(()=>{
  const g=PIQUE,p=g.P,r=g.riv,b=g.bolas[0],series=[]
  for(let j=0;j<7;j++){
   p.posesion('riv',true);p.rel=60;p.pa=p.pb=0
   r.pon(-.5,-.2,Math.PI/2);p.agarra(r,b);g.yo.pon(-6,0,Math.PI/2)
   // Rebote ofensivo controlado, después de un fallo en el aro.
   b.libre=true;b.t=.8;b.toques=1;b.gol=0;b.quien='riv'
   b.p=[-.5,-.2,1.4];b.v=[0,0,-1]
   r.tiene=false;r.est='libre'
   p.pausa=0;p.fase='suelta';p.rebote(b)
   if(!r.tiene||p.fase!=='vivo')throw Error('Nico no tomó su rebote')
   const tiros=[]
   let last=r.ult
   for(let i=0;i<120*12;i++){
    g.pasoUno()
    if(r.ult&&last!==r.ult){
     last=r.ult
     tiros.push([r.ult.tipo,Number(Math.hypot(...r.a.pos).toFixed(1))])
    }
    if(p.fase==='muerta'||p.fase==='corte'||tiros.length===1)break
   }
   series.push({tiros,rel:p.rel})
  }
  return series
 })
 for(const {tiros,rel} of series){
  assert.ok(rel<59&&rel>47)
  assert.equal(tiros.length,1)
  assert.ok(tiros[0][1]>1.5,JSON.stringify(tiros))
 }
 const distancias=series.map(s=>s.tiros[0][1])
 assert.ok(new Set(distancias).size>=2,JSON.stringify(series))
 console.log('Distancia del segundo intento en metros, tras el rebote propio.',distancias)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
