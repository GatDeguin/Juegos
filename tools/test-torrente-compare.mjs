import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const path=(process.argv[2]||'qa/torrente/20261226-RSI01')+'/'
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:1320,height:976},offline:true})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto(pathToFileURL(path+'comparar.html').href)
 const opts=await p.locator('#scene option').evaluateAll(opts=>opts.map(el=>el.value))
 for(const opt of opts.slice(0,-3)){
  await p.selectOption('#scene',opt)
  await p.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())))
  assert.ok(await p.evaluate(()=>[...document.images].every(i=>i.naturalWidth===1280)))
 }
 await p.selectOption('#scene','rapidos')
 await p.click('[data-at="100"]')
 await p.click('[data-at="50"]')
 await p.screenshot({path:path+'control.jpg',quality:92})
 for(const opt of opts.slice(-3)){
  await p.selectOption('#scene',opt)
  await p.waitForFunction(()=>[...document.querySelectorAll('video')].every(v=>v.currentTime>.38&&!v.paused&&v.readyState>1))
  await p.click('#play')
  await p.click('#step')
  await p.click('#speed')
  const durations=await p.evaluate(()=>[...document.querySelectorAll('video')].map(v=>[v.duration,v.videoWidth,v.videoHeight,v.currentTime]))
  console.log(opt,durations)
  assert.ok(durations.every(([t,w,h])=>t>3.9&&w===960&&h===540))
  await p.evaluate(()=>{document.querySelectorAll('video').forEach(v=>v.currentTime=2.42)})
  await p.waitForFunction(()=>[...document.querySelectorAll('video')].every(v=>!v.seeking))
  await p.screenshot({path:path+'control-'+opt+'.jpg',quality:91})
 }
 await p.selectOption('#scene','gruta')
 await p.setViewportSize({width:412,height:890})
 await p.click('#real')
 assert.equal(await p.locator('figure').evaluate(x=>x.clientWidth),1280)
 assert.ok(await p.locator('#viewport').evaluate(x=>x.scrollLeft>300))
 await p.waitForFunction(()=>[...document.querySelectorAll('audio')].every(a=>a.duration>5))
 await p.goto(pathToFileURL(path+'despues/controles/repeticion.webm').href)
 await p.waitForFunction(()=>document.querySelector('video')?.videoWidth>0)
 console.log('Repetición descargada y decodificada')
 assert.deepEqual(errors,[])
}finally{await b.close()}
