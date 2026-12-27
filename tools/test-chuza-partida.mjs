import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome'})
const p=await b.newPage({offline:true,viewport:{width:960,height:540}})
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.setDefaultTimeout(65000)
try{
 await p.addInitScript(()=>{
  localStorage.setItem('chuza',JSON.stringify({pref:{},yo:{n:'Río'},rec:{},des:{tut:1},est:{},cap:1}))
  const raf=requestAnimationFrame.bind(window)
  window.requestAnimationFrame=f=>window.manual?0:raf(f)
 })
 await p.goto(pathToFileURL(process.argv[2]||'docs/Chuza.html').href)
 await p.waitForSelector('#carga.ido',{state:'attached'})
 for(const s of ['[data-a=jugar]','[data-a=libre]','[data-s=subsuelo]','[data-r=zurda]','[data-b="0"]','[data-c=mouse]','[data-g=seguir]'])await p.locator(s).first().click()
 await p.waitForFunction(()=>CHUZA.est==='apuntar')
 await p.evaluate(()=>window.manual=true)
 const play=async frames=>p.evaluate(n=>{
  const j=CHUZA
  for(let i=0;i<n;i++)j.cuadro(1/60)
  j.m.tam()
  if(['rival','resultado','final'].includes(j.est))j.m.dibujar(1/60)
  return j.est
 },frames)
 let turns=0,ai=0,last=''
 for(let i=0;i<1450;i++){
  const state=await play(36)
  if(state==='barrida'||state==='repe'||state==='resultado')await p.waitForTimeout(35)
  if(state==='apuntar'){
   await p.keyboard.down('Space')
   await play(46+turns%7)
   await p.keyboard.up('Space')
   await play(24)
   turns++
  }else if(state==='final')break
  else if(state==='rival'&&last!==state)ai++
  last=state
  if(turns>24)throw Error('No se detectó la suelta')
 }
 const end=await p.evaluate(()=>[CHUZA.est,CHUZA.partida?.J.map(j=>j.pl.cuadros.length)])
 console.log('Subsuelo · La Zurda',turns,ai,end)
 assert.equal(end[0],'final')
 assert.ok(turns>=10&&ai>=10)
 assert.deepEqual(errors,[])
} catch(e){
 console.log((await p.locator('body').innerText()).slice(-420),errors.slice(-2))
 throw e
}finally{await b.close()}
