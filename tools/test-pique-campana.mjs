// Recorre el calendario y las revanchas con acciones del juego.
// Reloj acelerado. Sin datos personales, puntuaciones editadas ni red.
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:960,height:540},offline:true})
 const err=[]
 p.on('pageerror',e=>err.push(e.message))
 await p.goto(pathToFileURL(process.argv[2]||'Pique-Offline.html').href+'?q=eco')
 await p.waitForFunction(()=>window.PIQUE?.listo,null,{timeout:140000})
 await p.evaluate(async()=>{
  const g=PIQUE
  g.manual=true;g.ctl='kb'
  await g.inicia('club',()=>new g.Tutorial())
  await g.temporada(0)
 })
 let encuentros=0
 for(let i=0;i<9&&encuentros<36;encuentros++){
  await p.waitForFunction(k=>PIQUE.modo==='juego'&&PIQUE.P.temp===k,i)
  const fin=await p.evaluate(async seed=>{
   const g=PIQUE,p=g.P,j=g.yo,r=g.riv,I=g.In
   const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
   Math.random=rng;g.semilla(rng)
   const tick=async()=>{
    if(p.fase==='corte'){await new Promise(ok=>setTimeout(ok,238));return}
    if(p.fase==='fin'){await new Promise(ok=>setTimeout(ok,980));return}
    const me=j.tiene&&p.fase==='vivo',def=r.tiene&&p.fase==='vivo'
    const open=p.pausa<=0
    const d=Math.hypot(...j.a.pos)
    const gap=Math.hypot(r.a.pos[0]-j.a.pos[0],r.a.pos[1]-j.a.pos[1])
    I.x=I.y=0;I.corre=false;I.cruce=false;I.tira=false
    if(open&&me){
      if(j.est==='dribla'){
        if(d<7.48&&d>5.5&&p.p24>12){I.y=-1;I.corre=true}
        else if(Math.hypot(...j.a.vel)<.1||p.p24<9)I.tira=true
      }else if(j.est==='tiro')I.tira=j.t<.553
    }else if(open&&def){
      I.y=gap>1.02?1:0
      I.corre=gap>1.35
      I.cruce=gap<1.37&&r.est==='dribla'
      I.tira=r.est==='tiro'&&r.t>.1||r.est==='bandeja'
    }else if(p.fase==='suelta'){I.y=1;I.corre=true}
    for(let t=0;t<4&&p.fase!=='fin'&&p.fase!=='corte';t++)g.pasoUno()
    g.UI.tick(1/30)
    if(p.rep){g.pinta(0);if(g.modo==='rep')document.querySelector('#repx').click()}
   }
   for(let t=0;t<9000&&g.modo==='juego';t++)await tick()
   if(g.modo!=='fin')throw Error([p.fase,g.modo,p.t,p.rel,p.pa,p.pb].join(' '))
   g.pinta(.15)
   return {sede:p.sede,r:p.rival,k:p.temp,a:p.pa,b:p.pb,pts:document.querySelector('#finp h2').textContent,progreso:g.D.temp[p.temp]||0,tiros:p.s.tiros}
  },6409+encuentros)
  console.log(i+1,fin.sede,fin.r,fin.a+'–'+fin.b,fin.pts,'tiros',fin.tiros,'progreso',fin.progreso)
  assert.equal(fin.k,i);assert.ok(fin.a!==fin.b)
  if(fin.a>fin.b){assert.ok(fin.progreso);i++;if(i===9){assert.equal(fin.pts,'Campeón');break}}
  const btn=fin.a>fin.b?'Siguiente partido':'Revancha'
  await p.getByRole('button',{name:btn,exact:true}).click()
 }
 const progreso=await p.evaluate(()=>PIQUE.TEMP.map((_,i)=>PIQUE.D.temp[i]))
 console.log('Progreso',progreso)
 assert.ok(progreso.every(x=>x>0))
 assert.deepEqual(err,[])
}finally{await b.close()}
