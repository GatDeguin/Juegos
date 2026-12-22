// Real-time keyboard pass in the packaged game. No simulator fast-forward.
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const out=process.env.RASANTE_FRAMES||'qa/rasante/rsi2/'
fs.mkdirSync(out,{recursive:true})
const b=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
const failures=[]
try{
 const p=await b.newPage({viewport:{width:1280,height:720}})
 p.on('pageerror',e=>{console.error(e);failures.push(e.message)})
 const shot=async name=>p.screenshot({path:out+name+'.jpg',quality:94})
 const click=k=>p.click('[data-do="'+k+'"]')
 const phase=k=>p.waitForFunction(k=>__flight.current.state===k,k,{timeout:30000})
 await p.goto((process.env.RASANTE_URL||pathToFileURL('Rasante-Offline.html').href)+'?qa=1')
 await phase('home');await click('sound');await click('keys');await phase('ready')
 await p.keyboard.press('Space')
 await p.evaluate(()=>{
  let last='',pov=false
  const key=(code,on)=>window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code}))
  function fly(){
   const {state,f}=__flight.current
   if(state!=='flight')return
   const {s}=f
   const mode=s>1648&&s<1815||s>2030&&s<2250
   if(pov!==mode){key('KeyC',true);key('KeyC',false);pov=mode}
   const code=s>1574&&s<1622||s>3040&&s<3086?'ArrowRight':s>1720&&s<1762||s>3210&&s<3259?'ArrowLeft':''
   if(code!==last){if(last)key(last,false);if(code)key(code,true);last=code}
   requestAnimationFrame(fly)
  }
  fly()
 })
 for(const [at,name] of [[1590,'elegir'],[1650,'casco'],[1910,'racha'],[2092,'cascada'],[3085,'lengas']]){
  await p.waitForFunction(s=>__flight.current.f.s>s||__flight.current.f.crashes,at,{timeout:95000})
  assert.equal(await p.evaluate(()=>__flight.current.f.crashes),0)
  await shot(name)
 }
 await phase('pull');await shot('apertura')
 await p.keyboard.press('Space');await phase('canopy')
 await p.keyboard.down('ArrowRight')
 await p.waitForFunction(()=>__flight.current.sail.ticks>=217)
 await shot('paracaidas');await p.keyboard.up('ArrowRight')
 await p.waitForFunction(()=>__flight.current.sail.ticks>=750)
 assert(await p.evaluate(()=>__flight.current.state==='canopy'&&document.querySelector('#ui').hidden&&document.querySelector('main').matches(':empty')))
 await shot('panorama')
 await phase('finish')
 await p.evaluate(()=>Promise.all(document.querySelector('main').getAnimations().map(a=>a.finished)))
 await shot('marcas')
 assert(await p.evaluate(()=>__flight.current.sail.x>2))
 const result=await p.evaluate(()=>[__flight.current.f.t,document.querySelector('.summary').innerText,localStorage.getItem('rasante-distance-valley')])
 console.log(result);assert(+result[2]>100)
 for(const [width,height] of [[390,844],[844,390],[1280,720]]){
  await p.setViewportSize({width,height})
  await shot('resultado-'+width)
  assert(await p.evaluate(()=>[...document.querySelectorAll('.result button')].every(b=>b.getBoundingClientRect().bottom<=innerHeight+1&&b.getBoundingClientRect().top>=0)))
 }
 await click('replay');await click('play')
 const download=p.waitForEvent('download')
 await click('photo')
 const d=await download
 assert(d.suggestedFilename().endsWith('.png'))
 await d.saveAs(out+'foto.png');assert(fs.statSync(out+'foto.png').size>120000)
 await click('end');await click('home');await p.reload()
 await p.waitForSelector('.pb');await shot('records')
 assert.deepEqual(failures,[])
}finally{await b.close()}
