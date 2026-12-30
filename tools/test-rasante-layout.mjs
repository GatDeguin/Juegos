import fs from 'node:fs'
import path from 'node:path'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {controls} from './rasante-flight.mjs'
import assert from 'node:assert/strict'
const out=process.env.RASANTE_FRAMES||'qa/rasante/layout'
fs.mkdirSync(out,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--use-angle=d3d11','--mute-audio']})
const p=await b.newPage({viewport:{width:1152,height:648}})
const errors=[],report=[]
p.on('pageerror',e=>errors.push(e.message))
p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,380))})
try{
 await p.addInitScript(()=>{
  const raf=window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame=f=>raf(t=>{if(!window.freeze)f(t)})
 })
 await p.goto(pathToFileURL('Rasante-Offline.html').href+'?qa=1')
 await p.evaluate(()=>document.fonts.ready)
 await p.evaluate(async()=>{await __flight.prepare(false);window.freeze=true})
 await p.waitForTimeout(180)
 function ui(){
  const layers=['#ui .meter','.flybuttons','#statusLine','#turnGoal','#controlHint','#branch','#contact','#danger','#chain','#msg','#signal','.speed','#rec','.launch','.cover h1','.home .choices','.home .pb','.stages','.resultActions','.report h2','main a.brand','.pullCord','.finishClock','.playbar','.holdDive']
  const rects=[]
  for(const sel of layers){
   const e=document.querySelector(sel)
   if(!e||!e.offsetWidth||!e.offsetHeight||!e.checkVisibility()||sel==='.launch')continue
   const {left,top,right,bottom,width,height}=e.getBoundingClientRect()
   rects.push({sel,left,right,top,bottom,w:width,h:height})
  }
  const overflow=rects.filter(x=>x.left< -2||x.right>innerWidth+2||x.top< -2||x.bottom>innerHeight+2).map(a=>a.sel)
  const collisions=[]
  for(let i=0;i<rects.length;i++)for(let j=i+1;j<rects.length;j++){
   const a=rects[i],b=rects[j]
   const cols=Math.min(a.right,b.right)-Math.max(a.left,b.left)
   const rows=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)
   if(cols>3&&rows>3)collisions.push([a.sel,b.sel,Math.round(cols*rows)])
  }
  return {name:document.body.dataset.state,collisions,overflow,rects}
 }
 for(const [width,height] of [[1152,648],[390,844],[360,640],[844,390],[1920,1080],[1080,1920]]){
  const extent=width+'x'+height
  const log=async(name,snap=false)=>{
   const row=await p.evaluate(ui);report.push({extent,name,...row,label:name})
   const contradiction=await p.evaluate(()=>{
    const signal=document.querySelector('#signal:not([hidden])')?.innerText||''
    return signal.includes('Fin de racha')&&!!document.querySelector('#chain:not([hidden])')||
     signal.includes('Alas abiertas')&&[...document.querySelectorAll('#msg,#danger:not([hidden])')].some(el=>el.innerText.includes('Abrí las alas'))
   })
   assert.ok(!contradiction,extent+' '+name+' contradictory cue')
   if(snap||row.collisions.length||row.overflow.length||process.argv.includes('--all'))await p.screenshot({animations:'disabled',path:path.join(out,extent+'-'+name+'.png')})
   if(row.collisions.length||row.overflow.length)console.log(extent,name,row.collisions,row.overflow)
  }
  await p.setViewportSize({width,height})
  await p.evaluate(()=>{__flight.act('home');__flight.act('ice')})
  await log('inicio',true)
  await p.evaluate(async()=>{
   localStorage.setItem('rasante-lines-2-ice',JSON.stringify({clean:2}))
   __flight.act('duel');await __flight.prepare(false)
  })
  await log('preparar',width===390)
  await p.evaluate(()=>__flight.fly())
  for(const [s,label] of [[1392,'teclado'],[1608,'arco'],[1881,'racha'],[1959,'ochenta'],[2010,'cierre'],[2140,'llegada']]){
   await p.evaluate(({s,driver})=>{
    const d=eval('('+driver+')'),q=__flight,{f,view}=q.current
    while(f.s<s&&!f.done&&f.t<19)q.tick(d(f.s))
    q.syncHUD();view.render(f,'chase')
   },{s,driver:controls.toString()})
   await log(label,s===1881||s===1608)
  }
  await p.evaluate(()=>__flight.finalHUD());await log('abrir',width===390)
  await p.evaluate(()=>__flight.finish())
  await log('resultado',true)
  await p.evaluate(()=>__flight.act('advance'))
  await log('turno',width===390)
  await p.evaluate(async()=>{
   const q=__flight;await q.prepare(false);q.fly()
   const {f,view}=q.current
   while(!f.crashes&&f.t<10)q.tick({turn:0,dive:0})
   q.syncHUD();view.render(f,'chase')
  })
  await log('choque',width===390||width===1152)
  await p.evaluate(async()=>{
   const q=__flight;q.act('home');q.act('explore');q.act('trainExterior');await q.prepare(false);q.fly()
   const {f,view}=q.current
   while(f.s<1841&&f.t<12)q.tick({turn:f.s>1560&&f.s<1620?-1:f.s>1838&&f.s<1894?1:0,dive:0})
   q.syncHUD();view.render(f,'chase')
  })
  await log('ladera',width===390||width===1152)
  await p.evaluate(()=>{
   const q=__flight,{f}=q.current
   while(!f.done&&f.t<21)q.tick({turn:f.s<1894?1:0,dive:0})
   q.finish()
  })
  await log('individual',true)
  await p.evaluate(()=>__flight.act('home'));await log('con-marcas',width===390)
 }
 assert.deepEqual(errors,[])
 assert.deepEqual(report.filter(r=>r.collisions.length||r.overflow.length).map(r=>[r.extent,r.label,r.collisions,r.overflow]),[])
 console.log('Escenas',report.length,'con solapamientos',report.filter(r=>r.collisions.length).length)
}finally{
 fs.writeFileSync(path.join(out,'layout.json'),JSON.stringify({errors,report},null,2))
 await b.close()
}
