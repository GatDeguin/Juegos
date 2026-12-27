// Primera apertura en un perfil de Chrome nuevo y segunda navegación en la misma pestaña.
// Acepta una compilación portátil aislada. El reloj se lee dentro de la página.
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createRequire} from 'node:module'
const modules=resolve(process.env.GAMES_DEPS||'node_modules')
const dep=name=>createRequire(import.meta.url)(resolve(modules,name))
const {chromium}=dep('playwright')
const file=pathToFileURL(resolve(process.argv[2]||'Tenis-Offline.html')).href
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:768,height:432}})
 await p.context().setOffline(true)
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message,e.stack?.slice(0,200))})
 p.on('console',m=>{if(m.type()==='error'){console.log('console',m.text().slice(-350));errors.push(m.text().slice(-350))}})
 await p.addInitScript(()=>{
  const stages=window.times={stages:[]}
  navigator.mediaDevices.getUserMedia=()=>{stages.video=true;throw Error('Cámara inesperada')}
  let last=''
  const sensor=new MutationObserver(()=>{
   const load=document.querySelector('#load'),sky=document.querySelector('#skyMsg')
   const text=load?.textContent||''
   const status=sky&&!sky.classList.contains('hide')?sky.textContent:''
   const step=[load?.style.pointerEvents==='none'?'':text,status].filter(Boolean).join(' · ')
   const t=Math.round(performance.now())
   if(step!==last){stages.stages.push([t,step]);last=step}
   if(!stages.menu&&(!load||load.style.pointerEvents==='none')&&document.querySelector('#play')?.onclick){
    stages.menu=t
    const button=document.querySelector('[data-k="games"] [data-v="1"]')
    button.scrollIntoView({block:'center'})
    const rect=button.getBoundingClientRect(),hit=document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2)
    stages.accessible=hit?.closest('button')===button
    if(stages.accessible)hit.click()
    stages.selected=window.__tenis?.S.games
   }
   if(!stages.hdr&&window.__tenis?.hdr&&!status){
    const h=__tenis.hdr
    stages.hdr=t;stages.sky=[h.tex.image.width,h.tex.image.height,h.avg,+h.norm.toFixed(6)]
   }
   if(!stages.global&&window.__tenis)stages.global=t
   if(stages.hdr&&stages.menu&&stages.global&&!load){sensor.disconnect();stages.ready=true}
  })
  sensor.observe(document,{childList:true,subtree:true,attributes:true,attributeFilter:['class','style']})
 })
 for(const pass of ['frio','reapertura']){
  await p.goto(file,{waitUntil:'commit',timeout:150000})
  await p.waitForFunction(()=>window.times?.ready,null,{timeout:150000})
  const result=await p.evaluate(()=>({...times,selected:__tenis.S.games,marks:performance.getEntriesByType('mark').map(m=>[m.name,Math.round(m.startTime)])}))
  console.log(pass,JSON.stringify(result))
  assert.ok(result.accessible&&!result.video)
  assert.equal(result.selected,1)
  assert.deepEqual(result.sky.slice(0,2),[2048,1024])
  assert.ok(result.sky[2]>0&&result.sky[3]>0)
  const mark=Object.fromEntries(result.marks)
  assert.ok(mark['tenis.menu']<=mark['tenis.luz']&&mark['tenis.luz']<=mark['tenis.materiales']&&mark['tenis.materiales']<=mark['tenis.cancha'])
  assert.equal(result.marks.filter(([name])=>name.startsWith('tenis.etapa.')).length,4)
 }
 // Al cambiar de opción se reutiliza el mapa y se descartan mensajes anteriores.
 const same=await p.evaluate(async()=>{
  const t=window.__tenis,map=t.hdr
  const pick=v=>document.querySelector('[data-k="sky"] [data-v="'+v+'"]').click()
  pick('proc')
  if(t.hdr||!document.querySelector('#skyMsg').classList.contains('hide'))return false
  pick('hdri')
  await new Promise(ok=>requestAnimationFrame(ok))
  return t.hdr===map&&t.scene.background===map.tex&&document.querySelector('#skyMsg').classList.contains('hide')
 })
 assert.ok(same,'Reutilización del cielo de día')
 assert.deepEqual(errors,[])
}finally{await browser.close()}

