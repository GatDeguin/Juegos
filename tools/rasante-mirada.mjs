// One fixed physical frame, rendered again at every camera offset.
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {run} from './rasante-flight.mjs'
const id=process.argv[2]
assert(/^[a-z0-9_-]{1,48}$/i.test(id||''))
const file='informes/rasante/Mirada-'+id.toUpperCase()+'.html'
const b=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
 const p=await b.newPage({viewport:{width:960,height:540}})
 await p.goto(pathToFileURL('Rasante-Offline.html').href+'?qa=1')
 const {frames}=run('valley')
 const shots=await p.evaluate(async f=>{
  __flight.act('ice');await __flight.prepare(false);__flight.act('home')
  const {view}=__flight.current,c=document.querySelector('#world')
  view.resize('high')
  return ['pov','chase'].map(m=>Array.from({length:25},(_,i)=>{
   const gaze={x:(i-12)/12,y:0,depth:0,yaw:0,pitch:0}
   view.render(f,m,false,0,{gaze})
   return c.toDataURL('image/jpeg',.91)
  }))
 },frames.find(f=>f.s>=1652))
 assert(shots.every(row=>new Set(row).size===25))
 fs.writeFileSync(file,`<!doctype html><html lang="es-AR"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <title>RASANTE · Mirada</title>
 <style>
 *{box-sizing:border-box}body{margin:0;background:#07111c;color:#f2f6ff;font:15px system-ui}main{max-width:min(1170px,154vh);width:95%;margin:3vh auto}nav,section{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
 h1{margin:0 auto 0 0;font:italic 1000 clamp(20px,3vw,32px) Arial;letter-spacing:-1px}b{color:#ffcc22}
 button{border:0;font:inherit;font-weight:650;border-radius:18px;color:inherit;background:#1b2c3f;padding:8px 14px;cursor:pointer}
 button[aria-pressed=true]{background:#ffcb24;color:#06131d}p{color:#c4d4e2;line-height:1.45}
 canvas{width:100%;border-radius:12px;cursor:ew-resize;touch-action:pan-y;display:block;margin:16px 0}input{accent-color:#ffce1f;flex:1;min-width:80px}
 @media(max-width:500px){h1{width:100%;margin-bottom:8px}body{font-size:14px}}
 </style><main><nav><h1>RASANTE <b>//</b> MIRADA</h1><button id="pov">Casco</button><button id="chase">3.ª persona</button></nav>
 <canvas width="960" height="540" aria-label="Ojo de Hielo, a 1652 metros"></canvas>
 <section>Izquierda<input aria-label="Posición lateral de la cabeza" type="range" min="0" max="24" value="12">Derecha <button id="reset">Centrar</button></section>
 <p>Arrastrá sobre el hielo. Fijate cuánto se mueven las paredes cercanas respecto de la aguja iluminada. El piloto permanece en el mismo punto del vuelo.</p>
 <p>Vista previa sin webcam · 25 posiciones de cámara simuladas en cada vista. En el juego, mové la cabeza para mirar e incliná los hombros para girar.</p></main>
 <script>
 const photos=${JSON.stringify(shots)},c=document.querySelector('canvas'),g=c.getContext('2d'),bar=document.querySelector('input')
 const ready=photos.map(a=>a.map(src=>{const im=new Image();im.src=src;im.onload=draw;return im}))
 let mode=0
 function draw(){
  const i=ready[mode][bar.value];if(i.complete&&i.naturalWidth)g.drawImage(i,0,0)
  pov.setAttribute('aria-pressed',mode===0);chase.setAttribute('aria-pressed',mode===1)
 }
 pov.onclick=()=>{mode=0;draw()};chase.onclick=()=>{mode=1;draw()};reset.onclick=()=>{bar.value=12;draw()}
 bar.oninput=draw
 function move(e){const r=c.getBoundingClientRect();bar.value=24*(e.clientX-r.left)/r.width;draw()}
 c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);move(e)}
 c.onpointermove=e=>{if(c.hasPointerCapture(e.pointerId))move(e)}
 draw()
 </script></html>`)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto(pathToFileURL(file).href)
 await p.waitForFunction(()=>document.querySelector('canvas').getContext('2d').getImageData(5,5,1,1).data[3]>0)
 for(const width of [1280,390]){
  await p.setViewportSize({width,height:780})
  for(const mode of ['#pov','#chase']){
   await p.click(mode)
   const values=[]
   for(const i of [0,12,24]){
    await p.locator('input').fill(String(i))
    await p.waitForFunction(()=>ready.flat().every(im=>im.naturalWidth>0))
    values.push(await p.evaluate(()=>document.querySelector('canvas').toDataURL('image/jpeg',.15)))
   }
   assert.equal(new Set(values).size,3)
   await p.click('#reset')
   assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth&&document.querySelector('input').value==='12'))
  }
 }
 assert.deepEqual(errors,[])
 console.log('Mirada · ambas vistas, 50 posiciones, escritorio y móvil',file)
}finally{await b.close()}
