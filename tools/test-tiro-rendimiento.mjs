// Medir el HTML portátil final. No cambia el reloj de simulación ni las opciones de Chrome.
// Uso: node tools/test-tiro-rendimiento.mjs [carpeta] [1280] [720] [tv,primera,cinematica]
import fs from 'node:fs'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
const [out='qa/rendimiento',w='1280',h='720',views='tv,tv,tv']=process.argv.slice(2)
const file=path.resolve(process.env.ARCADE_ROOT||'.','Tiro-Libre-Offline.html')
const width=+w,height=+h
const rain=Number(process.env.RAIN||0)
assert.ok([0,.4,1].includes(rain),'RAIN debe ser 0, 0.4 o 1')
const cameras=['tv','tercera','primera','cinematica','arquero','dron','senal']
const order=views.split(',')
assert.ok(order.length<=9&&order.every(v=>cameras.includes(v)))
if(!process.env.MEMORIA)fs.mkdirSync(out,{recursive:true})
const b=await chromium.launch({channel:'chrome'})
const page=await b.newPage({offline:true,viewport:{width,height},deviceScaleFactor:1})
const errors=[]
page.setDefaultTimeout(180000)
page.on('pageerror',e=>errors.push(e.message.slice(0,550)))
page.on('console',m=>{
 if(m.type()==='error'&&/shader|webgl|gl_invalid/i.test(m.text())||m.text().includes('Oclusión y lente'))errors.push(m.text().slice(0,640))
})
function summarize(frames){
 const dt=[]
 for(let i=1;i<frames.length;i++)dt.push(frames[i]-frames[i-1])
 const ms=frames.at(-1)-frames[0]
 dt.sort((a,b)=>a-b)
 const pct=p=>+dt[Math.floor(p*(dt.length-1))]?.toFixed(1)
 const slow=dt.slice(-Math.ceil(dt.length*.01))
 const low1=+(1000*slow.length/slow.reduce((a,b)=>a+b,0)).toFixed(2)
 return {samples:dt.length,ms:Math.round(ms),low1,fps:+(1000*dt.length/ms).toFixed(2),p50:pct(.50),p95:pct(.95),p99:pct(.99),max:pct(1),over25:dt.filter(t=>t>25).length}
}
try{
 await page.addInitScript(({rain,light})=>{
  // Forzar el nivel elegido también al recargar el sitio, con adaptación apagada.
  localStorage.setItem('tiroLibreCfg',JSON.stringify({q:'alta',autoQ:false,cam:'tv',view:'tv',light,wet:rain>0,rain,shots:10}))
 },{rain,light:process.env.SKY||'noche'})
 const t0=Date.now()
 await page.goto(pathToFileURL(file).href,{timeout:180000})
 await page.waitForFunction(()=>document.querySelector('#lightSel').dataset.sky&&document.querySelector('#kbBtn').onclick)
 await page.locator('#kbBtn').click()
 await page.waitForFunction(()=>document.body.classList.contains('canShoot'))
 const bootMs=Date.now()-t0
 const inspect=()=>page.evaluate(()=>{
  const canvas=document.querySelector('#gl canvas'),gl=canvas.getContext('webgl2')
  const ext=gl.getExtension('WEBGL_debug_renderer_info')
  const read=sel=>document.querySelector(sel)
  return {size:[canvas.width,canvas.height],drawing:[gl.drawingBufferWidth,gl.drawingBufferHeight],
   gpu:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),q:read('#qSel').value,auto:read('#autoQuality').checked,
   sky:read('#lightSel').dataset.sky,resolution:read('#lightSel').dataset.resolution,
   wet:read('#wetChk').checked,rain:Number(read('#lightSel').dataset.rain),rainSetting:Number(read('#rainSel').value)}
 })
 const setup=await inspect()
 console.log('Inicio',bootMs,'ms',setup)
 assert.equal(setup.q,'alta')
 assert.equal(setup.auto,false)
 assert.equal(setup.rain,rain)
 assert.equal(setup.rainSetting,rain)
 if(rain)assert.equal(setup.wet,true)
 assert.deepEqual(setup.drawing,[width,height])
 assert.equal(setup.resolution,'2k')
 await page.evaluate(()=>{
  const measure=window.__tlMeasure={frames:[],events:[],active:true}
  requestAnimationFrame(function frame(now){
   if(!measure.active)return
   measure.frames.push(now)
   requestAnimationFrame(frame)
  })
 })
 const mark=async label=>page.evaluate(tag=>{
  const m=window.__tlMeasure
  m.events.push({tag,i:m.frames.length,shot:document.querySelector('#shot').textContent,view:document.querySelector('#cSel').value})
 },label)
 await page.waitForTimeout(2200)
 const results=[]
 for(const [i,cam] of order.entries()){
  await page.waitForFunction(n=>document.body.classList.contains('canShoot')&&document.querySelector('#shot').textContent.startsWith('Tiro '+n+' de '),i+1,{timeout:30000})
  if(await page.inputValue('#cSel')!==cam)await page.keyboard.press(String(cameras.indexOf(cam)+1))
  assert.equal(await page.inputValue('#cSel'),cam)
  await mark('apuntar')
  await page.waitForTimeout(1700)
  await page.keyboard.down('ArrowRight')
  await page.waitForTimeout(235)
  await page.keyboard.up('ArrowRight')
  await page.keyboard.down('Space')
  await page.waitForFunction(()=>parseInt(document.querySelector('#pwVal').textContent)>=63,null,{timeout:6000})
  await mark('rematar')
  await page.keyboard.up('Space')
  await page.waitForFunction(n=>document.querySelectorAll('#dots .g,#dots .m').length===n,i+1,{timeout:15000})
  await mark('resultado')
  await page.waitForTimeout(1850)
  await mark('fin')
  const {frames,events}=await page.evaluate(()=>window.__tlMeasure)
  const [aim,kick,result,end]=events.slice(-4).map(e=>e.i)
  const r={n:i+1,view:cam,play:summarize(frames.slice(aim,end)),aim:summarize(frames.slice(aim,kick+1)),kick:summarize(frames.slice(kick,result+1)),result:summarize(frames.slice(result,end))}
  console.log(r.n,cam,r.play,'remate',r.kick.fps)
  results.push(r)
 }
 const end=await inspect()
 const trace=await page.evaluate(()=>{window.__tlMeasure.active=false;return window.__tlMeasure})
 const all=summarize(trace.frames.slice(trace.events[0].i,trace.events.at(-1).i))
 // Asociar intervalos largos al último hito observado. La etiqueta fin
 // incluye repetición y preparación del tiro siguiente.
 const delays=[]
 let cursor=0
 for(let i=trace.events[0].i+1;i<trace.events.at(-1).i;i++){
  const ms=trace.frames[i]-trace.frames[i-1]
  if(ms<=25)continue
  while(trace.events[cursor+1]?.i<=i-1)cursor++
  const {tag,view,i:start}=trace.events[cursor]
  delays.push([1+Math.floor(cursor/4),view,tag,Math.round(trace.frames[i-1]-trace.frames[start]),+ms.toFixed(1)])
 }
 assert.equal(delays.length,all.over25)
 if(delays.length)console.log('Intervalos >25 ms · tiro, vista, fase, inicio (ms), duración (ms)',delays.slice(0,30))
 const record={browser:b.version(),width,height,bootMs,setup,end,results,all,delays,errors,...trace}
 if(!process.env.MEMORIA)fs.writeFileSync(path.join(out,'tiro-'+width+'-'+order.join('-')+'.json'),JSON.stringify(record,null,2))
 console.log('Serie',all)
 assert.deepEqual(end,setup)
 assert.deepEqual(errors,[])
}finally{await b.close()}
