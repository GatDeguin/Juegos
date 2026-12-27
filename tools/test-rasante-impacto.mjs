import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import {start,step,frame,impactTicks,impactPose,dt} from '../src/rasante/flight.mjs'
for(const dive of [0,1]){
 const f=start()
 for(let i=0;i<396;i++){
  const v=f.speed
  step(f,{dive})
  assert.ok((f.speed-v)/dt<=9.81)
  assert.ok(f.speed**2<=25-2*9.81*f.y+.01)
 }
 console.log('A los 3,3 s',dive?'picada':'neutro',f.speed*3.6,'km/h',-f.y,'m de caída')
}
const f=start()
while(!f.reset&&f.t<12)step(f,{turn:-1})
assert.equal(f.crashes,1)
assert.ok(f.hit.speed>5&&f.speed===0)
const hit=frame(f)
for(let i=0;i<impactTicks;i++){
 assert.equal(f.speed,0)
 assert.equal(f.x,hit.x)
 if(i===21)assert.ok(impactPose(frame(f)).recoil>.8)
 if(i===impactTicks-1)assert.equal(impactPose(f).veil,1)
 step(f,{turn:-1})
}
assert.equal(impactPose(f).veil,1)
assert.equal(f.s,f.checkpoint)
assert.equal(f.penalty,2)
for(let i=0;i<100;i++)step(f,{})
assert.equal(impactPose(f),null)
assert.equal(f.penalty,2)
if(process.argv.includes('--sim'))process.exit()

const b=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await b.newPage({offline:true,viewport:{width:800,height:450}}),errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-280))})
 await p.goto(pathToFileURL(process.argv[2]||'docs/Rasante.html').href+'?qa=1')
 await p.click('[data-do=keys]')
 await p.waitForFunction(()=>window.__flight?.current.state==='ready',null,{timeout:120000})
 await p.evaluate(()=>{
  const a=__flight
  a.act('quality');a.act('quality')
  window.observado=[]
  function observa(){
   const {state,f}=a.current
   if(state==='flight'&&f.hit){
    const msg=document.querySelector('#msg').textContent
    observado.push([f.reset,msg,document.querySelector('#speed').textContent,f.penalty])
    if(f.reset>30&&a.current.mode!=='pov')a.act('mode')
   }
   requestAnimationFrame(observa)
  }
  observa()
 })
 await p.keyboard.press('Space')
 await p.keyboard.down('ArrowLeft')
 await p.waitForFunction(()=>observado.some(a=>a[3]===2&&!a[0]),null,{timeout:120000})
 await p.keyboard.up('ArrowLeft')
 const estados=await p.evaluate(()=>observado)
 const detenido=estados.filter(a=>a[0])
 assert.ok(detenido.length&&detenido.every(a=>a[2]==='0'))
 assert.ok(detenido.some(a=>a[1].includes('Impacto')))
 assert.ok(detenido.some(a=>a[1].includes('Volviendo')))
 assert.ok(estados.some(a=>a[1].includes('En vuelo')))
 assert.deepEqual(errors,[])
 console.log('Chrome · teclado, impacto en tercera persona, POV y regreso al control con +2 s')
}finally{await b.close()}
