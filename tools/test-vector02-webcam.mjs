// Entrada sintética a la salida del detector. Sin permisos ni captura física.
// Se usa el lector, el filtro, las manos de los menús y la partida compilada.
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {pilot} from './vector02-pilot.mjs'

const route=process.argv.includes('--roof')?2:1
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--enable-unsafe-swiftshader','--disable-background-networking']})
try{
 const p=await browser.newPage({offline:true,viewport:{width:1280,height:720}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message.slice(0,180)))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-170))})
 await p.addInitScript(()=>{
  let now=500,frames=[]
  performance.now=()=>now
  window.requestAnimationFrame=f=>frames.push(f)
  window.Worker=class {
   postMessage(msg){
    if(msg.role==='hands'){
     window.vision=this
     queueMicrotask(()=>this.onmessage({data:{ready:true}}))
    }else msg.image?.close()
   }
   terminate(){}
  }
  navigator.mediaDevices.getUserMedia=async()=>{
    const c=document.createElement('canvas');c.width=640;c.height=480
    const video=c.captureStream(15)
    c.getContext('2d').fillRect(0,0,640,480)
    return video
  }
  // El sensor entrega 30 cuadros/seg. La posición simulada corresponde al
  // centro de la palma, no a la punta del índice al cerrar la pinza.
  window.sample=(pose='open',X=.5,Y=.5)=>{
   const x=.5+.49*(X-.5),y=.5+.5*(Y-.5)-.04
   const points=Array.from({length:21},()=>({x,y}))
   points[0].y=y+.12
   for(const j of [5,9,13,17]){
     for(let a=0;a<4;a++)points[j+a]={x:x+(j-11)*.008,y:y-a*.035}
     if(pose==='fist')points[j+3].y=y+.07
   }
   if(pose==='pinch')points[4]=points[8]
   now+=1000/30
   window.vision.onmessage({data:{time:now,hands:pose==='lost'?[]:[{points}]}})
   const q=frames;frames=[]
   for(const f of q)f(now)
  }
  localStorage.setItem('vz02_prefs',JSON.stringify({quality:0,volume:0}))
 })
 await p.goto(pathToFileURL(process.argv.includes('--local')?'VectorZero-Webcam.html':'docs/VectorZero-Webcam.html').href+'?webcam#qa')
 await p.waitForFunction(()=>window.vectorTest?.page==='pair',null,{polling:100,timeout:10000})
 await p.addScriptTag({content:'window.pilot='+pilot.toString()})
 const out=await p.evaluate(route=>{
  const v=vectorTest
  const check=(ok,label)=>{if(!ok)throw Error([label,v.page,v.g?.sector.index,v.g?.phase,v.input.gesture,v.g?.message,JSON.stringify(v.input.aim)].join(' | '))}
  const give=(frames,...args)=>{for(let i=0;i<frames;i++)sample(...args)}
  const select=(key)=>{
    give(16,'open')
    const r=document.querySelector('[data-a="'+key+'"]').getBoundingClientRect()
    const x=(r.x+r.width/2)/innerWidth,y=(r.y+r.height/2)/innerHeight
    give(14,'open',x,y)
    give(3,'pinch',x,y)
  }
  give(25,'open')
  check(!v.input.lost&&v.input.cam,'calibración')
  check(v.page==='play'&&v.g.radio?.message,'enlace sin pinza ni presentación')
  give(7,'open')
  give(69,'open')
  check(v.g.slot===0&&v.g.armory===0,'primera campaña en tiro simple')
  give(22,'lost')
  const t=v.g.t
  give(18,'lost')
  check(v.g.t===t&&v.input.lost,'pausa por señal')
  give(5,'pinch')
  check(!v.g.file.shots,'reenganche con pinza')
  give(12,'open')
  give(44,'open',.967,.045)
  check(v.page==='pause','pausa gestual')
  select('settings');check(v.page==='settings','ajustes')
  select('back');check(v.page==='pause','volver')
  select('play');check(v.page==='play','reanudar')
  // Reducir el número de muestras visuales durante el recorrido acelerado.
  // Todos los pasos de simulación, los objetivos y el DOM siguen activos.
  const render=v.view.render.bind(v.view)
  let steps=0,old='',prev=null,age=0
  v.view.render=(g,dt,events)=>{
    if(++steps%64===0||events.some(e=>['gate','win','clear'].includes(e.name))||!g.t)render(g,dt,events)
  }
  const jobs=new Set(),supplies=[]
  let current=null,sectors=0,completed=0,kills=0
  for(let i=0;i<23000;i++){
    const g=v.g
    if(v.page==='result'&&g.file.finished)break
    check(g&&g.phase!=='failed','fin prematuro')
    // La pinza sólo es necesaria en la introducción. No confirmar nunca
    // un resumen intermedio, ni siquiera al cambiar de capítulo.
    check(v.page==='play'&&!document.querySelector('#ui .record,#ui [data-a=next],#ui [data-a=play]'),'pantalla intermedia')
    if(g!==current){
      check(g.sector.index===sectors&&completed===sectors,'salto o repetición de sector')
      if(current){
        if(current.kit){
          check(current.kit.broken,'se omitió el botiquín')
          check(current.file.aidUntil===g.file.aidUntil,'cura perdida en el pasillo')
        }
        check(current.transition>=current.endDelay&&g.phase==='travel','transición incompleta')
        check(current.file.score===g.file.score&&g.file.kills===kills,'avance perdido')
      }
      if(sectors>=18)check(g.file.route===route,'cambio de ruta')
      current=g
      sectors++
      kills+=g.sector.waves.join('').length
    }
    if(g.phase==='task')jobs.add(g.sector.job)
    if(g.phase==='clear'&&completed<sectors){
      check(g.file.index===sectors&&g.file.kills===kills,'faltó una oleada')
      check(!g.sector.job||jobs.has(g.sector.job),'faltó una interacción')
      completed++
    }
    if(g.phase==='fight'&&g.kit&&!g.kit.broken){
      const {x,y,z}=g.kit
      const point=g.project(x,y,z)
      // Cruzar la pantalla sin un salto imposible de palma. Esperar
      // la apertura y pulsar con la misma pinza que dispara la V-9.
      give(3,'open',(v.input.aim.x+point.x)/2,(v.input.aim.y+point.y)/2)
      give(8,'open',point.x,point.y)
      check(g.trace(v.input.aim)?.kit===g.kit,'mira en botiquín')
      const before=g.hp
      give(3,'pinch',point.x,point.y)
      check(g.kit.broken&&g.recovery,'rotura por pinza')
      check(before===g.maxHP?g.file.aidUntil===g.kit.end:g.hp===before+1,'una sola cura por pinza')
      supplies.push(g.sector.index)
      prev=point
      give(4,'open',point.x,point.y)
      continue
    }
    const cmd=pilot(g,route,true)
    const aim=cmd.aim||{x:.5,y:.5}
    const dist=Math.hypot((aim.x-v.input.aim.x)*1.778,aim.y-v.input.aim.y)
    const key=g.sector.index+'-'+g.phase+'-'+g.wave
    if(key!==old){age=0;prev=null;old=key}
    check(age++<1450,'atasco '+key+' · '+g.signed+' · '+g.focus)
    const jump=prev&&Math.hypot((prev.x-aim.x)*1.333,prev.y-aim.y)
    if(jump>.46){
      prev={x:(prev.x+aim.x)/2,y:(prev.y+aim.y)/2}
      sample('open',prev.x,prev.y)
      continue
    }
    prev=aim
    if(g.phase==='task'){
      // Abrir al llegar al objetivo y mantener. La confirmación de folio
      // requiere que el gesto venga de fuera del botón central.
      if(age<11||g.entry&&age%44<6){sample('open',.49,.32);continue}
      sample('open',aim.x,aim.y)
    }else if(cmd.covered)sample('fist',.5,.5)
    else if(cmd.fire&&dist<.043&&['open','pinch'].includes(v.input.gesture)){
      sample('pinch',aim.x,aim.y)
    }else sample('open',aim.x,aim.y)
  }
  check(v.page==='result'&&v.g.file.finished&&completed===30&&v.g.file.index===30,'resultado')
  check(supplies.join(',')==='9,28','los dos botiquines antes de Centinela e Ícaro')
  const result={supplies,route:v.g.file.route,sectors,jobs:jobs.size,kills:v.g.file.kills,saved:v.g.file.saved,mistakes:v.g.file.mistakes,arrests:v.g.file.arrests}
  check(localStorage.getItem('vz02_armory')==='1'&&v.g.reward,'premio de primera campaña')
  select('home');check(v.page==='home','volver al inicio')
  select('continue');give(68,'open')
  check(v.g.armory===1&&v.g.slot===1&&v.g.phase==='fight','triple de segunda campaña')
  give(12,'open',.25,.26);give(23,'pinch',.25,.26)
  check(v.g.file.shots===3,'una sola ráfaga por pinza')
  give(12,'open',.5,.5);give(13,'open',.9,.56);give(26,'fist',.9,.56)
  check(v.g.slot===0&&v.g.weapon===0,'volver al tiro simple con el puño')
  give(14,'open',.5,.5);give(12,'open',.25,.26);give(23,'pinch',.25,.26)
  check(v.g.file.shots===4,'una sola bala por pinza en simple')
  return result
 },route)
 assert.deepEqual(errors,[])
 assert.ok(out.sectors===30&&out.jobs===19&&out.route===route&&out.arrests===2&&out.saved===18)
 console.log('Entrada óptica sintética · menús, recuperación y campaña',out)
}finally{await browser.close()}
