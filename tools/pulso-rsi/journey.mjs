import {createServer} from 'node:http'
import {writeFileSync,readFileSync,mkdirSync,existsSync} from 'node:fs'
import {resolve,sep} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const folder=process.env.VIDEO_QA||'qa/pulso-rsi'
mkdirSync(folder,{recursive:true})
// Optional local A/B test with the same captureStream, browser and tracker.
const version=process.env.QA_BUILD
if(version){
  assert.match(version,/^[a-z0-9_-]+$/i)
  assert.ok(!process.env.PUB&&!process.env.OFFLINE)
  assert.ok(existsSync(resolve(folder,'game-'+version+'.html')))
}
const server=createServer((req,res)=>{
  const name=resolve('docs','.'+new URL(req.url,'http://localhost').pathname)
  if(!name.startsWith(resolve('docs')+sep)||!existsSync(name)){res.writeHead(404);res.end();return}
  res.setHeader('Content-Type',name.endsWith('.wasm')?'application/wasm':name.endsWith('.js')?'text/javascript':name.endsWith('.html')?'text/html; charset=utf-8':'application/octet-stream')
  const archived=version&&name===resolve('docs','Pulso.html')
  const tracker=version&&resolve(folder,'tracker-'+version+'.js')
  const previous=tracker&&name===resolve('docs','tracker.js')&&existsSync(tracker)
  res.end(readFileSync(previous?tracker:archived?resolve(folder,'game-'+version+'.html'):name))
})
await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
const base='http://127.0.0.1:'+server.address().port+'/'
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})

const dir=resolve(folder,'journey-'+(version||'current'))
mkdirSync(dir,{recursive:true})
const errors=[],states=[]
try{
 const p=await browser.newPage({viewport:{width:1280,height:720}})
 p.setDefaultTimeout(9500)
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 const inspect=async (name,picture=false)=>{
   await p.waitForTimeout(120)
   const data=await p.evaluate(()=>({
     screen:pulso.screen,mode:pulso.fight?.opts.mode,state:pulso.fight?.state,
     training:pulso.fight?.training,route:!!storyTest.story.active,
     title:document.querySelector('h1')?.textContent,
     width:document.body.scrollWidth,lang:document.documentElement.lang,
     actions:Array.from(document.querySelectorAll('[data-act]')).filter(b=>b.getClientRects().length).map(b=>b.dataset.act),
     copy:document.body.innerText.slice(0,1100)
   }))
   states.push({name,...data})
   if(picture)await p.screenshot({path:dir+'/'+name+'.jpg',quality:91})
   return data
 }
 const screen=key=>p.waitForFunction(k=>pulso.screen===k,key)
 const act=async (key,to)=>{
   await p.locator('[data-act="'+key+'"]:visible').first().click()
   if(to)await screen(to)
 }
 const back=async to=>{await p.keyboard.press('Escape');await screen(to)}
 await p.goto(base+'Pulso.html#qa')
 await p.waitForFunction(()=>!!window.pulso)
 await screen('home')
 await inspect('portada',true)
 await act('options','options')
 for(const key of ['rules','keys','access','audio']){
   await act(key,key);await inspect(key);await back('options')
 }
 await act('language');assert.equal((await inspect('idioma')).lang,'en')
 await act('language');await back('home')
 await act('training','training');await inspect('entrenar')
 await act('bagMenu','bagMenu');await inspect('gimnasio',true)
 await act('bag','fight');await p.waitForFunction(()=>pulso.fight?.bag?.frame>5)
 await inspect('libre',true)
 await act('pause','pause');await inspect('pausa-bolsa')
 await act('endPractice','results');await inspect('balance-bolsa',true)
 await act('bagMenu','bagMenu')
 await act('bagDrill','fight')
 await p.waitForFunction(()=>pulso.fight?.bag?.frame>5)
 await inspect('blanco',true)
 assert.equal(await p.evaluate(()=>pulso.fight.bag.elapsed),0)
 await p.keyboard.down('j')
 await p.waitForFunction(()=>pulso.fight.bag.started)
 await p.keyboard.up('j')
 await p.evaluate(()=>{for(let i=0;i<3700&&pulso.advance();i++){}})
 await screen('results')
 const bag=await p.evaluate(()=>[pulso.fight.bag.elapsed,pulso.fight.bag.limit,pulso.fight.stats.thrown])
 assert.deepEqual(bag,[3600,3600,1])
 const balance=await inspect('precision-completa',true)
 assert.ok(balance.actions.includes('bagMenu')&&balance.actions.includes('home'))
 assert.ok(!balance.actions.includes('training'))
 await back('bagMenu');await back('training');await back('home')
 await act('training');await act('practice','select')
 await act('rival3');await act('fixed');await inspect('practica-fija',true)
 await act('start','fight');await act('pause','pause')
 await act('history','history');await back('pause')
 await act('options','options');await back('pause')
 await act('keys','keys');await act('pause','pause')
 await act('endPractice','results');await inspect('resumen')
 await act('training','training');await back('home')
 await act('tutorial','fight');await inspect('aprendizaje',true)
 await act('pause','pause');await act('home','home')
 await act('trial','select');await act('rival12');await inspect('desafio')
 await act('start','fight');await inspect('crono');await act('pause','pause');await act('home','home')
 await act('arcade','select')
 assert.equal((await inspect('plantel')).actions.filter(x=>/^rival/.test(x)).length,18)
 await act('rival6');await act('start','fight')
 await p.waitForFunction(()=>pulso.fight.state==='fight')
 await inspect('ring',true)
 await act('pause','pause');await act('rematch','fight')
 // Drive the real fixed-step loop to the end without waiting for every draw.
 await p.evaluate(()=>{
   for(let i=0;i<40000&&pulso.advance();i++){}
   if(!pulso.record.done)throw Error('El combate no terminó')
 })
 await screen('results');await inspect('resultado',true)
 const tape=await p.evaluate(()=>pulso.profile.replay?.digest)
 assert.ok(tape)
 await act('replay','replay');await inspect('archivo')
 await act('watch','fight')
 await p.keyboard.press('KeyH')
 assert.equal(await p.locator('#bars').isVisible(),false)
 await p.keyboard.press('KeyH')
 assert.ok(await p.locator('#bars').isVisible())
 assert.ok(await p.evaluate(()=>{
   for(let i=0;i<40000&&pulso.advance();i++){}
   return pulso.record.valid()
 }))
 await screen('replay');await back('results')
 await act('history','history');await inspect('historial');await back('results')
 await act('home','home');await act('board','board')
 assert.ok((await inspect('tabla',true)).copy.includes('ARCADE'))
 await back('home')
 await p.reload();await screen('home')
 assert.equal(await p.evaluate(()=>pulso.profile.replay?.digest),tape)
 await act('campaign','fight')
 await p.waitForTimeout(390);await inspect('campana',true)
 await p.locator('#holdFilm').click()
 assert.ok(await p.locator('#cinema').evaluate(e=>e.classList.contains('held')))
 await p.locator('#holdFilm').click()
 await p.locator('#skipBoutFilm').click()
 await p.waitForFunction(()=>!storyTest.story.active)
 // Staged wins test chapter transitions and persistence, not opponent difficulty.
 for(let i=0;i<18;i++){
   if(i){
     await act('campaign','fight')
     if(await p.evaluate(()=>storyTest.story.active))await p.locator('#skipBoutFilm').click()
   }
   const level=await p.evaluate(()=>{
     const {story,fight:f}=storyTest
     if(f.opts.rival===1){
       const goal=document.querySelector('#medal'),title=goal.textContent
       story.event('parry')
       if(goal.textContent!==title)throw Error('Opponent awarded a player block')
       story.event('block')
       if(goal.textContent===title)throw Error('Block not credited')
     }
     f.end('player','KO')
     pulso.advance()
     return f.opts.rival
   })
   assert.equal(level,i)
   if(i===17){
     await p.locator('#skipBoutFilm').waitFor({state:'visible'})
     assert.ok((await inspect('epilogo',true)).copy.includes('EPÍLOGO'))
     await p.keyboard.press('KeyS')
   }
   await screen('results')
   assert.equal(await p.evaluate(()=>pulso.profile.cleared),i+1)
 }
 await inspect('campeon',true)
 await p.reload();await screen('home')
 assert.equal(await p.evaluate(()=>pulso.profile.cleared),18)
 await act('campaign','restartLeague')
 await inspect('reiniciar');await act('renew','fight')
 assert.equal(await p.evaluate(()=>pulso.profile.cleared),0)
 await p.reload();await screen('home')
 await act('credits','credits');await back('home')
 await act('exit','exit');await inspect('salida')
 await act('home','home')
 await p.setViewportSize({width:390,height:844})
 for(const [key,name] of [['home','movil'],['training','movil-entrenar'],['bagMenu','movil-bolsa'],['webcam','movil-camara']]){
   if(key!=='home')await act(key,key)
   const row=await inspect(name,true)
   assert.ok(row.width<=390,name)
 }
 await act('camBack','bagMenu');await back('training');await back('home')
 assert.deepEqual(errors,[])
 console.log(states.map(s=>s.name).join(', '), 'OK')
}catch(error){
 console.log('Luego de',states.at(-1)?.name)
 const page=browser.contexts()[0].pages()[0]
 console.log(await page.evaluate(()=>[window.pulso?.screen,document.body.innerText.slice(0,420)]))
 throw error
}finally{
 writeFileSync(dir+'/audit.json',JSON.stringify({states,errors},null,2)+'\n')
 await browser.close();server.close()
}
