import {buildSync} from 'esbuild'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const source=buildSync({entryPoints:['src/ritmo-gimnasio.js'],bundle:true,format:'iife',globalName:'gym',
 write:false,platform:'browser',target:'es2022'}).outputFiles[0].text
const resource=name=>fs.readFileSync('src/props/'+name).toString('base64')
const globals=`const RING_KIT="${resource('esquina.bin')}",RING_MESH="${resource('ring.bin')}",RING_SKIN=${fs.readFileSync('src/props/ring-textures.json','utf8')},PROP="${resource('pu.glb')}";`
const head=fs.readFileSync('src/base/pu.html','utf8').split('</head>')[0]
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({offline:true,viewport:{width:1100,height:680}})
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(-300))})
 await page.setContent(head+'</head><body></body>')
 await page.addScriptTag({content:globals+source})
 const runs=await page.evaluate(()=>{
  const rows=[]
  for(const mode of ['perita','soga'])for(let i=0;i<3;i++){
   const s=gym.serieRitmo(mode,i)
   const pattern=[]
   for(let j=0;j<s.count;j++){
    const key=s.hand(j)
    pattern.push(key)
    s.press(s.due(j)+(j%3-1)*.073,key)
   }
   s.advance(s.due(s.count))
   if(s.best!==s.count||s.hits!==s.count||!s.done||!s.early||!s.late||!s.exact)throw Error('Serie incompleta')
   rows.push([mode,i+1,s.bpm,s.count,pattern.join('')])
  }
  const r=gym.serieRitmo('perita',0)
  r.press(r.due(0),'R')
  r.press(r.due(0)+.2,'R')
  r.press(r.due(1),'R')
  r.advance(200)
  if(!r.done||r.hits!==1||r.wrong!==1||r.extra!==1||r.combo!==0)throw Error('Conteo de errores')
  return rows
 })
 console.log('Series por modo, ritmo y conteo',runs)
 await page.evaluate(()=>{
  let time=100,frameId=0
  const callbacks=new Map()
  window.requestAnimationFrame=cb=>{callbacks.set(++frameId,cb);return frameId}
  window.cancelAnimationFrame=id=>callbacks.delete(id)
  performance.now=()=>time
  window.step=ms=>{
   time+=ms
   for(const [id,cb] of [...callbacks]){callbacks.delete(id);cb(time)}
  }
  window.results={returned:0,keys:[],camera:false}
  if(navigator.mediaDevices)navigator.mediaDevices.getUserMedia=()=>{results.camera=true;throw Error('Cámara inesperada')}
  addEventListener('keydown',e=>results.keys.push(e.code))
 })
 const snap=async label=>{if(process.env.RITMO_PREFIX)await page.screenshot({path:process.env.RITMO_PREFIX+'-'+label+'.jpg'})}
 const key=code=>page.keyboard.press(code)
 const step=ms=>page.evaluate(ms=>step(ms),ms)
 for(const modo of ['perita','soga']){
  const bag=modo==='perita'
  await page.evaluate(modo=>gym.abrirRitmo({modo,volver:()=>results.returned++,lang:modo==='soga'?1:0,volume:()=>0}),modo)
  await page.evaluate(()=>dispatchEvent(new Event('resize')))
  await snap(modo+'-ready')
  await key('Enter')
  await step(500)
  await key('p')
  await step(8000)
  await key('p')
  const period=60000/(bag?66:78)
  await step(3*period-500)
  await key(bag?'j':'Space')
  await step(145)
  await snap(modo+'-golpe')
  assert.equal(await page.locator('.tally').textContent(),bag?'1/8':'1/12')
  for(let i=1;i<(bag?8:12);i++){
   await step(i===1?period-145:period)
   await key(bag?(i%2?'k':'j'):'Space')
  }
  await step(period)
  assert.equal(await page.locator('.go').textContent(),bag?'Siguiente serie':'Next set')
  await key('Enter')
  await step(60000)
  assert.equal(await page.locator('.go').textContent(),bag?'Reintentar':'Retry')
  assert.equal(await page.locator('.stage').textContent(),'2/3')
  // Reintentar la segunda serie tras perderla y terminar la tercera.
  const remaining=bag?[[80,12,'jjkk'],[96,16,'jkjjkjkk']]:[[96,24], [116,40]]
  for(const [index,[bpm,count,keys]] of remaining.entries()){
    await key('Enter')
    assert.equal(await page.locator('.stage').textContent(),(index+2)+'/3')
    const gap=60000/bpm
    for(let i=0;i<count;i++){
      await step((i?1:3)*gap)
      await key(bag?keys[i%keys.length]:'Space')
    }
    await step(gap)
    assert.equal(await page.locator('.tally').textContent(),count+'/'+count)
  }
  assert.equal(await page.locator('.go').textContent(),bag?'Volver a empezar':'Start over')
  await key('Enter')
  assert.equal(await page.locator('.stage').textContent(),'1/3')
  await key('Escape')
  assert.equal(await page.locator('dialog').count(),0)
 }
 await page.setViewportSize({width:360,height:742})
 for(const modo of ['perita','soga']){
  await page.evaluate(modo=>gym.abrirRitmo({modo,volver:()=>results.returned++,reduced:true,volume:()=>0}),modo)
  await page.evaluate(bpm=>{document.querySelector('.go').click();step(3000*60/bpm)},modo==='perita'?66:78)
  await snap('vertical-'+modo)
  const mobile=await page.evaluate(hand=>{
   const b=document.querySelector('[data-key="'+hand+'"]')
   b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0}))
   step(115)
   const dialog=document.querySelector('dialog')
   const report=[dialog.scrollWidth<=dialog.clientWidth,document.querySelector('.tally').textContent]
   document.querySelector('.exit').click()
   return report
  },modo==='perita'?'L':'S')
  assert.deepEqual(mobile,[true,modo==='perita'?'1/8':'1/12'])
 }
 assert.deepEqual(await page.evaluate(()=>results),{returned:4,keys:[],camera:false})
 assert.deepEqual(errors,[])
 console.log('Inicio, pausa, acierto, progreso, fallo, reintento, móvil, salida y aislamiento de controles OK')
}finally{await browser.close()}
