import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {drive} from './brava-cases.mjs'
const dir=process.argv[2]||'qa/brava/turnos'
if(!process.env.MEMORIA)mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
try{
 const p=await browser.newPage({offline:true,viewport:{width:1280,height:720}})
 p.setDefaultTimeout(6500)
 const issues=[]
 p.on('pageerror',e=>issues.push(e.message))
 p.on('console',m=>{if(m.type()==='error')issues.push(m.text().slice(0,300))})
 const url=pathToFileURL(process.argv[3]||'docs/Brava.html').href
 // El modo de ensayo da por cargado el mar. Verificar primero el arranque
 // normal en frío, con las mismas pantallas por las que pasa el jugador.
 await p.goto(url,{timeout:30000})
 await p.click('#keyboard')
 await p.evaluate(()=>{
   window.bravaStages=[]
   const observe=()=>{
     const label=document.querySelector('#stage')
     const progress=document.querySelector('main progress')
     if(label?.offsetHeight&&progress?.offsetHeight&&bravaStages.at(-1)!==progress.value)bravaStages.push(progress.value)
     if(document.body.dataset.page==='loading')requestAnimationFrame(observe)
   }
   document.querySelector('#start').click()
   requestAnimationFrame(observe)
 })
 await p.waitForSelector('body[data-page=ride] #pause',{timeout:60000})
 assert.deepEqual(await p.evaluate(()=>window.bravaStages),[1,2,3])
 await p.click('#pause')
 await p.waitForSelector('body[data-page=pause] #resume')
 await p.goto(url+'?turnos#qa',{timeout:30000})
 const snap=async name=>{
   await p.evaluate(()=>document.fonts.ready)
   if(!process.env.MEMORIA)await p.screenshot({path:dir+'/'+name+'.jpg',quality:94})
   assert.ok(await p.evaluate(()=>document.querySelector('main').scrollWidth<=innerWidth+1),'Desborde en '+name)
 }
 const click=id=>p.click('#'+id)
 await snap('inicio');await click('setup')
 await p.selectOption('#count','4')
 await p.selectOption('#wind',{index:1})
 await p.selectOption('#quality','high')
 await p.fill('.lineup input','Sol')
 await snap('cuatro')
 await p.setViewportSize({width:390,height:844});await snap('vertical')
 await p.setViewportSize({width:844,height:390});await snap('horizontal')
 await p.setViewportSize({width:1280,height:720})
 await p.selectOption('#count','2')
 await click('begin')
 await click('keyboard');await snap('guia')
 await click('start')
 await p.evaluate(()=>{while(brava.mode==='ride')brava.advance({})})
 assert.equal(await p.evaluate(()=>brava.mode),'spill')
 await p.waitForSelector('#next')
 assert.equal(await p.evaluate(()=>brava.mode),'fall')
 assert.equal(await p.locator('#retry').count(),0)
 await click('next')
 await click('keyboard');await click('start')
 const data=await p.evaluate(fn=>{
   const drive=eval('('+fn+')')
   while(brava.mode==='ride'){
     const input=drive(brava.state,'grab')
     input.turn=Math.min(1,input.turn+.07)
     brava.advance(input)
   }
   const s=brava.state
   return {mode:brava.mode,score:s.score,wind:s.wind,board:s.board,tick:s.tick,lines:s.lines}
 },String(drive))
 console.log(data)
 assert.ok(data.mode==='result'&&data.score>0&&data.wind&&data.board===1)
 for(const [tick,pov] of [[172,false],[527,true],[923,false]]){
   const src=await p.evaluate(([t,v])=>{
     brava.draw(brava.history[t],v)
     return document.querySelector('canvas').toDataURL('image/jpeg',.97).split(',')[1]
   },[tick,pov])
   if(!process.env.MEMORIA)writeFileSync(dir+'/mar-'+tick+'.jpg',Buffer.from(src,'base64'))
 }
 await click('best');await click('exit');await click('next')
 await snap('ranking')
 assert.ok((await p.textContent('#winner')).includes('2 gana'))
 await click('rematch')
 assert.equal(await p.innerText('#rider').then(s=>s.toLowerCase()),'sol')
 await click('home');await click('setup')
 await p.selectOption('#quality','eco')
 await click('home');await click('keyboard');await click('start')
 assert.equal(await p.evaluate(()=>document.querySelector('canvas').width),896)
 assert.equal(await p.evaluate(()=>brava.state.wind),false)
 await click('pause');await click('home')
 await p.setViewportSize({width:375,height:667});await snap('inicio-movil')
 await p.setViewportSize({width:667,height:375});await snap('inicio-ancho')
 assert.deepEqual(issues,[])
 console.log('Turnos, caída, victoria, revancha, tabla, sudestada, perfiles y tamaños OK')
}finally{await browser.close()}
