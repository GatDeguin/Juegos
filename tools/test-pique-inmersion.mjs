// Ejecución aislada y determinista. No utiliza la webcam ni guarda partidas.
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import {ALTO,ARO,Pelota} from '../src/pique/src/pelota.js'

function trayectoria(x,z,v){
 const b=new Pelota()
 b.suelta([x,0,z],[0,0,v],[0,0,0],'yo')
 for(let i=0;i<380;i++)b.paso()
 return b
}
const centro=trayectoria(0,2.2,6),borde=trayectoria(-ARO,2.2,6)
assert.ok(centro.maxz>ALTO&&centro.desdeAbajo&&!centro.gol)
assert.ok(borde.maxz<ALTO&&borde.toques>0&&borde.rozoRed&&!borde.gol)
assert.equal(trayectoria(0,3.5,-2).gol,2)
console.log('Desde abajo, paso central sin puntos y contacto con malla y aro. Desde arriba, canasta válida.')

const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({offline:true,viewport:{width:960,height:540}}),errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.goto(pathToFileURL(process.argv[2]||'docs/Pique.html').href+'?q=eco')
 await page.waitForFunction(()=>window.PIQUE?.listo,null,{timeout:90000})
 await page.evaluate(()=>{
  const g=PIQUE
  g.manual=true;g.ctl='kb'
  g.semilla(()=>.01)
  return g.inicia('club',()=>new g.Tutorial())
 })
 const vista=await page.evaluate(()=>{
  const g=PIQUE,j=g.yo,p=g.P
  g.avanza(.8)
  g.In.y=1
  let max=0
  for(let i=0;i<360;i++){
   const a=p.vista
   g.pasoUno()
   max=Math.max(max,Math.abs(p.vista-a))
  }
  g.In.y=0
  j.pon(-4.3,0,Math.PI/2)
  p.agarra(j,g.bolas[0]);p.paso=2;p.n=p.esp=0;p.dice()
  g.avanza(1.4)
  return max*120
 })
 assert.ok(vista<=2.66)
 for(const vp of [{width:960,height:540},{width:420,height:850}]){
  await page.setViewportSize(vp)
  await page.evaluate(()=>{PIQUE.pinta(0);PIQUE.pinta(0)})
  await page.keyboard.press('e')
  const r=await page.evaluate(()=>{
   const g=PIQUE,j=g.yo,c=g.R.cam,b=g.bolas[0],n=g.P.n
   let limite=0,bajo=1
   for(let i=0;i<6;i++){
    g.avanza(.1);g.pinta(0)
    if(i===0&&g.P.n!==n)throw Error('Contó el cruce antes de recibir')
    bajo=Math.min(bajo,b.p[2])
    for(const pt of [b.p,j.a.palma('L'),j.a.palma('R')]){
     const q=c.position.clone().fromArray(pt).project(c)
     limite=Math.max(limite,Math.abs(q.x),Math.abs(q.y))
    }
   }
   g.avanza(.05)
   return {limite,bajo,recibido:g.P.n-n}
  })
  console.log(vp,r)
  assert.ok(r.limite<1&&r.bajo<.23&&r.recibido===1)
 }
 const tiro=await page.evaluate(()=>{
  const g=PIQUE,j=g.yo,b=g.bolas[0]
  j.pon(0,0,Math.PI/2);g.P.agarra(j,b)
  g.avanza(.4)
  g.In.tira=true;g.avanza(.46);g.In.tira=false
  const salida=j.ult.p
  g.avanza(.8)
  return {tipo:j.ult.tipo,radio:Math.hypot(salida[0],salida[1]),finita:b.p.every(Number.isFinite),inversa:b.desdeAbajo}
 })
 console.log('Bandeja desde el centro',tiro)
 assert.ok(tiro.tipo==='bandeja'&&tiro.radio>.36&&tiro.finita&&!tiro.inversa)
 await page.evaluate(()=>PIQUE.temporada(0))
 for(const quien of ['riv','yo']){
  const r=await page.evaluate(quien=>{
   const g=PIQUE,p=g.P,b=g.bolas[0]
   p.posesion('riv',true)
   g.avanza(.44)
   p.pausa=0
   b.p=[g.yo.a.pos[0]-.6,g.yo.a.pos[1],.85]
   p.manotea()
   const texto=()=>document.querySelector('#msj .t').textContent
   const suelta=b.libre&&!g.riv.tiene&&!g.yo.tiene&&texto()==='Pelota suelta'&&p.fase==='suelta'
   if(p.s.robos)throw Error('Robo contabilizado en el manotazo')
   g.avanza(.25)
   const at=quien==='yo'?g.yo:g.riv
   b.t=.5;b.p=[...at.a.pos.slice(0,2),.85];b.piques=1
   p.rebote(b)
   g.avanza(.18)
   return {suelta,robos:p.s.robos,poseedor:p.q,tiene:at.tiene&&!b.libre,msj:texto()}
  },quien)
  console.log('Recuperación',r)
  assert.ok(r.suelta&&r.poseedor===quien&&r.tiene)
  assert.equal(r.robos,+(quien==='yo'))
  assert.equal(r.msj,quien==='yo'?'Se la sacaste':'Nico la recuperó')
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
