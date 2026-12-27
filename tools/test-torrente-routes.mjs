import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {sections,gates,length} from '../src/torrente/course.mjs'

const dir=process.argv[2]||'qa/torrente/20261226-RSI01'
const b=await chromium.launch({channel:'chrome'})
try{
 const errors=[]
 const p=await b.newPage({viewport:{width:1230,height:930},offline:true,hasTouch:true})
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto(pathToFileURL(dir+'/metricas.html').href)
 assert.equal(await p.locator('tbody tr').count(),6)
 await p.screenshot({path:dir+'/control-rendimiento.jpg',quality:92})
 for(const i of [0,1,2]){
  await p.selectOption('#run',{index:i})
  for(const j of [0,1,2,3,4]){
   await p.selectOption('#region',{index:j})
   const s=await p.locator('output').textContent()
   assert.ok(s.includes('Antes')&&s.includes('Después'))
  }
 }
 await p.goto(pathToFileURL(dir+'/comparar.html').href)
 await p.selectOption('#scene','rio')
 await p.waitForFunction(()=>document.querySelector('video').currentTime>.23)
 await p.click('#play');await p.click('[data-at="0"]');await p.click('#real')
 for(const n of [4,5,6,7,8,9,10]){
  await p.locator('#scrub').evaluate((el,n)=>{el.value=n;el.dispatchEvent(new Event('input'))},n)
  await p.waitForFunction(()=>Array.from(document.querySelectorAll('video')).every(v=>!v.seeking))
  await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
  await p.locator('figure').screenshot({path:dir+'/cuadro-'+n+'.jpg',quality:95})
 }
 console.log('Gráfico y secuencia de la primera palada')
 for(const [library,game] of [['docs/index.html','Torrente.html'],['Jugar.html','Torrente-Offline.html']]){
  await p.goto(pathToFileURL(library).href)
  const link=await p.locator('a#torrente').getAttribute('href')
  assert.equal(link,game)
  await p.goto(new URL(link,p.url()).href)
  await p.waitForSelector('#webcam')
 }
 console.log('Enlaces de la biblioteca y entradas de juego')
 await p.goto('about:blank')
 await p.addInitScript(()=>{
  window.ms=0
  window.requestAnimationFrame=fn=>{window.cb=fn;return 1}
  window.tick=(dt=1000/60)=>window.cb(window.ms+=dt)
 })
 await p.goto(pathToFileURL('Torrente-Offline.html').href+'#qa')
 await p.click('#keys')
 await p.waitForFunction(()=>torrente.mode==='start',null,{polling:60})
 await p.evaluate(()=>{for(let n=0;n<35;n++)tick(100)})
 const touch=await p.context().newCDPSession(p)
 const a={x:420,y:620,id:1},c={x:870,y:610,id:2}
 const dispatch=(type,touchPoints)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints})
 await dispatch('touchStart',[a])
 await dispatch('touchStart',[a,c])
 assert.ok(await p.evaluate(()=>{for(let i=0;i<16;i++)tick();return torrente.state.braking>.5}))
 await dispatch('touchEnd',[])
 assert.ok(await p.evaluate(()=>{for(let i=0;i<24;i++)tick();return torrente.state.braking<.06}))
 await p.click('#pause')
 await p.click('#content [data-action="home"]')
 const starts=[]
 for(let i=0;i<sections.length;i++){
  await p.click('#format');await p.selectOption('#kind','1');await p.selectOption('#section',String(i))
  await p.click('#content [data-action="confirm"]');await p.click('#keys')
  await p.waitForFunction(()=>torrente.mode==='start',null,{polling:20})
  const state=await p.evaluate(()=>{
   for(let n=0;n<34&&torrente.mode==='start';n++)tick(100)
   return [torrente.state.s,torrente.state.next,torrente.state.first,document.querySelector('#points').textContent]
  })
  const at=sections[i][0],end=sections[i+1]?.[0]??length
  const total=gates.filter(g=>g.s>=at&&g.s<end).length
  assert.equal(state[0],at);assert.equal(state[1],state[2]);assert.equal(state[3],'0 / '+total)
  starts.push(state[0])
  await p.click('#pause')
  await p.click('#content [data-action="home"]')
 }
 console.log('Freno táctil y largadas de práctica verificadas',starts)
 assert.deepEqual(errors,[])
}finally{await b.close()}
