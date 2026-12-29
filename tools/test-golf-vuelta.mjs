// Prueba offline del relieve, la física del putt y el marcador. No usa webcam.
import {strict as assert} from 'node:assert'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import {COURSES} from '../src/golf/canchas.mjs'
import {Match} from '../src/golf/partida.mjs'

const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']})
const game=pathToFileURL(process.env.OFFLINE?'Golf-Offline.html':'docs/Golf.html')
try{
 for(const c of COURSES){
  const pars=c.holes.map(h=>h.par)
  for(const mode of ['golpes','hoyos']){
   const m=new Match({players:[{name:'Bel'},{name:'Leo'}],mode,pars})
   for(let h=0;h<8;h++){
    m.startHole(h)
    for(let i=0;i<2;i++){m.finish(pars[h]+m.current);m.next()}
    assert.equal(m.over,h===7)
   }
   assert.deepEqual(m.champions(),['Bel'])
   assert.equal(m.toPar(1),8)
   assert.equal(m.wins(0),8)
  }
  const p=await browser.newPage({viewport:{width:1024,height:576},offline:true,permissions:[]})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-420))})
  await p.goto(game.href+'?test&q=low&cancha='+c.id,{timeout:120000})
  await p.waitForFunction(()=>window.GOLF?.ready,null,{timeout:120000})
  const data=await p.evaluate(()=>{
   const g=GOLF,api=g.plus.st.api,results=[]
   // Acortar sólo la espera de la tarjeta. Se ejecuta la transición original.
   const schedule=window.setTimeout
   let next
   window.setTimeout=(fn,ms,...args)=>{if(ms===g.plus.cardTime()){next=fn;return}return schedule(fn,ms,...args)}
   for(const [hole,h] of api.holes.entries()){
    if(g.G.hole!==hole)throw Error('Secuencia de hoyos '+g.G.hole+' → '+hole)
    const tee=api.surface(...h.tee.c),green=api.surface(...h.pin)
    if(tee!=='tee'||green!=='green')throw Error([h.name,tee,green].join(' '))
    // Comprobar por separado que la salida asistida deja volar la pelota.
    // Se vuelve al mismo hoyo para ensayar la embocada con su propia física.
    g.view('tee',{hole,frames:1})
    const drive=g.shot(.94)
    if(!Number.isFinite(drive.total)||!(drive.carry>50))throw Error(h.name+' salida '+JSON.stringify(drive))
    const v=g.view('ball',{hole,at:[h.pin[0],h.pin[1]+.18],frames:1})
    const r=g.shot(.1)
    if(r.result!=='holed')throw Error(h.name+' '+v.club+' '+JSON.stringify(r))
    g.advance(6)
    results.push([h.name,Math.round(h.length),g.G.scores[hole]])
    if(hole<7){if(!next)throw Error('Faltó tarjeta en '+h.name);next();next=null}
   }
   const complete=g.plus.match.over,score=document.querySelector('#score').innerText
   document.querySelector('#again').click()
   return {results,complete,score,hole:g.G.hole,scores:g.G.scores.length,gl:g.renderer.getContext().getError()}
  })
  assert.deepEqual(errors,[]);assert.equal(data.gl,0)
  assert.equal(data.complete,true);assert.match(data.score,/Ronda terminada/i)
  assert.equal(data.results.length,8);assert.equal(data.hole,0);assert.equal(data.scores,0)
  console.log(c.name,'OK',data.results.map(r=>r[1]).join(' · '),'m')
  await p.close()
 }
}finally{await browser.close()}
