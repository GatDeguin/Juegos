import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'

// Regresión del HTML compilado. Los cierres se fuerzan en #qa, sin simular
// treinta sectores por premio. test-vector02-play cubre la campaña completa.
const web=process.argv.includes('--web')
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--disable-background-networking','--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({offline:true,viewport:{width:1280,height:720}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message.slice(0,220)))
 p.on('console',m=>{if(m.type()==='error'||/GL_INVALID|WebGL: INVALID/.test(m.text()))errors.push(m.text().slice(-230))})
 await p.addInitScript(()=>{
  navigator.mediaDevices.getUserMedia=async()=>{throw Error('Sin cámara')}
  let seed=1337
  Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 })
 const btn=key=>p.locator('[data-a="'+key+'"]').click()
 const stored=key=>p.evaluate(k=>JSON.parse(localStorage.getItem('vz02_'+k)),key)
 const rank=async()=>await stored('armory')??0
 const select=p.locator('select[data-key=slot]')
 const labels=[/V-9.*simple/i,/V-9.*triple/i,/Fulgor/i,/Trueno/i]
 async function settings(max,selected=max){
  await btn('settings')
  const options=await select.evaluate(s=>Array.from(s.options,o=>[o.value,o.disabled,o.text]))
  assert.equal(options.length,max+1,'Armas disponibles en Ajustes')
  for(const [i,[value,disabled,label]] of options.entries()){
   assert.equal(value,String(i))
   assert.equal(disabled,false)
   assert.match(label,labels[i])
  }
  assert.equal(await select.inputValue(),String(selected),'Arma inicial')
 }
 async function equipped(slot,reason){
  assert.deepEqual(await p.evaluate(()=>[vectorTest.g.slot,vectorTest.g.weapon]),[slot,[0,0,1,2][slot]],reason)
 }
 async function press(key,slot){
  await p.keyboard.press(key)
  await p.waitForFunction(()=>vectorTest.input.swap===-1)
  await equipped(slot,'Tecla '+key+' con máximo '+await rank())
 }
 await p.goto(pathToFileURL((web?'docs/':'')+'VectorZero-Webcam.html').href+'#qa')
 for(let max=0;max<=3;max++){
  assert.equal(await rank(),max,'Progreso al iniciar')
  await settings(max)
  if(!max){
   await p.locator('[data-key=quality]').selectOption('0')
   await p.locator('[data-key=reduced]').check()
  }
  await btn('back')
  await btn('continue')
  assert.equal(await p.evaluate(()=>vectorTest.page),'play')
  await p.waitForFunction(()=>vectorTest.g.phase==='fight')
  await equipped(max,'Inicio de campaña')
  if(max<2){
   // Un único gatillazo sostenido distingue los dos modos de la V-9.
   await p.mouse.move(42,42)
   await p.keyboard.down('f')
   await p.waitForFunction(t=>vectorTest.g.t>t+.6,await p.evaluate(()=>vectorTest.g.t))
   await p.keyboard.up('f')
   assert.equal(await p.evaluate(()=>vectorTest.g.file.shots),max?3:1,'V-9')
  }
  await p.keyboard.down('Space')
  await p.waitForFunction(()=>vectorTest.g.cover>.95)
  await press('1',0)
  for(let i=3;i>max;i--)await press(String(i+1),0)
  for(let i=max;i>0;i--)await press(String(i+1),i)
  await press('1',0)
  for(let i=1;i<=max+1;i++)await press('q',i%(max+1))
  await p.keyboard.up('Space')
  await p.evaluate(()=>vectorTest.g.fail('Reintento'))
  await p.waitForFunction(()=>vectorTest.g.relink)
  assert.equal(await p.evaluate(()=>vectorTest.page),'play','Reintento automático')
  await equipped(max,'Reintentar restaura el arma de entrada')
  assert.equal(await rank(),max,'Una derrota no acredita armas')

  if(!max){
   await p.evaluate(()=>{vectorTest.g.win();vectorTest.summary()})
   const partial=await stored('case')
   assert.equal(partial.index,1)
   assert.equal(await rank(),0,'Sector intermedio')
   for(const mode of ['replay','practice','arcade','duo','attack']){
    await p.evaluate(mode=>{
     const v=vectorTest
     v.begin(v.checkpoint(29,1),mode)
     v.g.win()
     v.summary()
    },mode)
    assert.equal(await rank(),0,mode)
    assert.deepEqual(await stored('case'),partial,mode)
   }
  }
  const next=Math.min(max+1,3)
  await p.evaluate(()=>{
   const v=vectorTest
   v.begin(v.checkpoint(29,1))
   v.g.win()
   v.summary()
  })
  assert.equal(await p.evaluate(()=>vectorTest.g.file.finished),true)
  assert.equal(await stored('case'),null)
  assert.equal(await rank(),next,'Premio al cerrar la campaña')
  await p.evaluate(()=>vectorTest.summary())
  assert.equal(await rank(),next,'El resumen repetido no otorga otro premio')
  await p.reload()
 }
 await settings(3)
 await select.selectOption('1')
 await p.reload()
 await settings(3,1)
 await btn('back')
 await btn('continue')
 await equipped(1,'Selección manual conservada')

 // Antes de que existiera el arsenal, desbloquear la última misión no
 // equivalía a ganarla. Sólo el cierre dejaba la clave con el valor «null».
 for(const closed of [false,true]){
  await p.evaluate(closed=>{
   localStorage.removeItem('vz02_armory')
   localStorage.setItem('vz02_prefs',JSON.stringify({weapon:2}))
   localStorage.setItem('vz02_unlocked','9')
   if(closed)localStorage.setItem('vz02_case','null')
   else localStorage.removeItem('vz02_case')
  },closed)
  await p.reload()
  await settings(closed?1:0)
 }
 await p.reload()
 await settings(1)
 assert.equal(await rank(),1,'Un único cierre en el guardado anterior')
 assert.deepEqual(errors,[])
 console.log(web?'Web':'Portátil','· Arsenal · 4 cierres forzados, 5 modos alternativos, teclas, V-9, reintentos, persistencia y migración OK')
}finally{await browser.close()}
