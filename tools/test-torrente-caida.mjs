import {chromium} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const [file='Torrente-Offline.html',dir='qa/torrente/vertigo/caida']=process.argv.slice(2)
const remote=file.startsWith('https://')
mkdirSync(dir,{recursive:true})
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:1280,height:720},offline:!remote})
 const errors=[],logs=[]
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 p.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(0,780));console.log(errors.at(-1))}})
 await p.addInitScript(()=>{
  window.requestAnimationFrame=f=>{window.nextFrame=f;return 1}
  window.ms=0;window.tick=(dt=1000/60)=>nextFrame(window.ms+=dt)
 })
 const res=await p.goto((remote?file:pathToFileURL(file).href)+'#qa',{timeout:90000})
 if(remote){assert.equal(res.status(),200);await p.context().setOffline(true)}
 await p.evaluate(()=>document.querySelector('#keys').click())
 await p.waitForFunction(()=>torrente.mode==='start',null,{polling:70,timeout:50000})
 await p.evaluate(()=>{for(let i=0;i<35&&torrente.mode==='start';i++)tick(100)})
 async function snap(name){
  const info=await p.evaluate(()=>{
   const {t,s,spill,dip,wet,hit,landing,spillSide}=torrente.state
   return {t,s,spill,dip,wet,hit,landing,spillSide,rays:torrente.rays}
  })
  logs.push({name,...info})
  await p.screenshot({path:dir+'/'+name+'.jpg',quality:95})
 }
 for(const [label,key] of [['izq','ArrowLeft'],['der','ArrowRight'],['suave','ArrowRight']]){
  const side=await p.evaluate(({key,label})=>{
   if(label==='suave'){
    const click=id=>document.querySelector('#content [data-action="'+id+'"]').click()
    document.querySelector('#pause').click()
    click('setup')
    document.querySelector('[name="still"]').click()
    click('back');click('continue')
    for(let i=0;i<26&&torrente.mode==='start';i++)tick(100)
   }
   torrente.seek(0)
   window.dispatchEvent(new KeyboardEvent('keydown',{code:key}))
   for(let i=0;i<55&&!torrente.state.spill;i++)tick(100)
   window.dispatchEvent(new KeyboardEvent('keyup',{code:key}))
   window.dispatchEvent(new KeyboardEvent('keydown',{code:'Space'}))
   return torrente.state.spillSide
  },{label,key})
  assert.equal(side,key==='ArrowLeft'?1:-1)
  for(const n of label==='suave'?[75,230]:[17,35,51,72,99,112,131,151,170,195,230]){
   await p.evaluate(n=>{for(let j=0;j<100&&torrente.state.spill>0&&torrente.state.spill<n/100;j++)tick(50)},n)
   await snap(label+n)
  }
  assert.equal(logs.at(-1).spill,0)
  assert.equal(logs.at(-1).hit,1)
  await p.evaluate(()=>window.dispatchEvent(new KeyboardEvent('keyup',{code:'Space'})))
  assert.ok(logs.find(a=>a.name===label+(label==='suave'?75:72)).dip>.94)
  if(label==='izq'){
   const start=await p.evaluate(()=>{
    torrente.seek(2126)
    for(let i=0;i<45&&!torrente.state.air;i++)tick(100)
    if(!torrente.state.air)throw Error('No se produjo el salto')
    return torrente.state.t-torrente.state.air.t
   })
   for(const n of [107,130,142,150,158]){
    await p.evaluate(t=>{while(torrente.state.t<t)tick()},start+n/60)
    await snap('salto'+n)
   }
  }
 }
 writeFileSync(dir+'/prueba.json',JSON.stringify(logs,null,2))
 assert.deepEqual(errors,[])
 console.log('Caída y recuperación por ambos lados, salto y movimiento reducido',logs.length)
}finally{await b.close()}
