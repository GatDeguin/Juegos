import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import {pilot} from './vector02-pilot.mjs'

// El cambio de sector y el reintento los decide el bucle real del HTML.
// Sólo adelantamos la simulación, sin pulsar botones entre escenas.
const browser=await chromium.launch({channel:'chrome',args:[
  '--mute-audio','--disable-background-networking','--enable-unsafe-swiftshader'
]})
try{
  const page=await browser.newPage({offline:true,viewport:{width:1280,height:720},reducedMotion:'no-preference'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message.slice(0,260)))
  page.on('console',m=>{
    if(m.type()==='error'||/GL_INVALID|WebGL: INVALID/.test(m.text()))errors.push(m.text().slice(0,260))
  })
  await page.addInitScript(()=>{
    let seed=47211
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  })
  await page.goto(pathToFileURL('docs/VectorZero-Webcam.html').href+'#qa')
  await page.waitForFunction(()=>window.vectorTest)
  await page.addScriptTag({content:'window.combatPilot='+pilot.toString()})
  await page.evaluate(()=>Object.assign(vectorTest.prefs,{quality:0,reduced:false,volume:0}))
  await page.locator('[data-a="continue"]').click()
  const checked=await page.evaluate(async()=>{
    const v=window.vectorTest,ui=document.getElementById('ui')
    const neutral={aim:{x:.02,y:.031},swap:-1,fire:false,covered:false,cam:false,lost:false}
    const frame=()=>new Promise(requestAnimationFrame)
    const saved=()=>localStorage.getItem('vz02_case')
    const check=(ok,why)=>{
      if(!ok)throw Error([why,v.page,v.g?.mode,v.g?.sector.index,v.g?.phase].join(' · '))
    }
    function playing(mode,index){
      check(v.page==='play'&&!ui.querySelector('button,.record,h2'),'Apareció un menú intermedio')
      check(v.g.mode===mode&&v.g.sector.index===index,'Sector inesperado')
      check(!v.view.gl.getContext().getError(),'Error de WebGL')
      return v.g
    }
    // Leer el texto que se pintó, también el traspaso de puesto en dúo.
    const hud=document.getElementById('hud').getContext('2d')
    function labels(){
      const original=hud.fillText,lines=[]
      hud.fillText=function(text,...args){
        lines.push(text)
        return original.call(this,text,...args)
      }
      try{v.paint()}finally{hud.fillText=original}
      return lines.join(' ').replace(/\s+/g,' ')
    }
    function advance(g,done,max=1440){
      for(let i=0;i<max&&!done();i++)g.update(1/120,neutral)
      check(done(),'El reloj no alcanzó la condición de salida')
    }
    async function finish(g){
      const {mode,sector}=g
      advance(g,()=>g.transition>g.endDelay)
      check(playing(mode,sector.index)===g,'El sector cambió antes del cierre')
      await frame()
    }

    const first=playing('campaign',0),record=saved()
    check(first.radio?.message&&JSON.parse(record)?.index===0,'Inicio sin radio o sin guardado')
    advance(first,()=>first.phase==='fight')
    first.fail('Blindaje agotado')
    await frame()
    check(playing('campaign',0)===first&&first.phase==='failed','Se omitió la recuperación')
    check(labels().includes('RESTABLECIENDO ENLACE'),'Falta el aviso de Zero')
    await finish(first)
    const retry=playing('campaign',0)
    check(retry!==first&&retry.relink&&retry.phase==='travel'&&retry.relay>0,'Reintento sin protección')
    check(saved()===record,'El reintento modificó el expediente')

    // Un expediente de campaña ya existe. Ningún modo alternativo puede
    // reemplazarlo, ni siquiera de forma transitoria al mostrar el resultado.
    const store=Storage.prototype.setItem
    let writes=0
    Storage.prototype.setItem=function(k,value){
      if(this===localStorage&&k==='vz02_case')writes++
      return store.call(this,k,value)
    }
    const intact=()=>check(!writes&&saved()===record,'Se escribió en la campaña ajena')
    try{
      for(const mode of ['duo','arcade','attack']){
        v.begin(v.checkpoint(2,1),mode)
        const g=playing(mode,2)
        if(mode==='duo')check(labels().includes('JUGADOR 1'),'Turno inicial equivocado')
        // El objetivo de esta parte es aislar el enlace de los modos.
        // La tarea real de este sector se prueba abajo en la repetición.
        g.win()
        const passage=g.exit?.passage
        check(passage?.id===4,'Falta el paso hacia el segundo capítulo')
        advance(g,()=>g.transition>g.endDelay-.55)
        if(mode==='duo')check(labels().includes('RELEVO / JUGADOR 2'),'Falta anunciar el relevo')
        await finish(g)
        const next=playing(mode,3)
        check(next.entrance===passage&&next.phase==='travel','Se perdió el enlace físico')
        advance(next,()=>next.t>.6)
        if(mode==='duo')check(labels().includes('JUGADOR 2'),'No cambió el puesto de tiro')
        if(mode==='attack')check(Number.isFinite(next.seconds)&&next.seconds>0,'Se perdió el cronómetro')
        intact()
      }

      const completed=[]
      async function automatic(mode,index,job,ending=false){
        const g=playing(mode,index)
        check(g.sector.job===job&&g.handoff,'La tarea no está asignada a Zero')
        // El piloto sólo combate. Desde que llega el encargo no se apunta
        // a ninguna opción, no se dispara y tampoco se usa permanencia.
        for(let j=0;j<4320&&['travel','fight'].includes(g.phase);j++){
          g.update(1/60,{...neutral,...window.combatPilot(g,1,false)})
          g.events.length=0
        }
        check(g.phase==='task'&&!g.signed,'Se omitió la tarea de '+job)
        const shots=g.file.shots
        check(labels().includes(g.handoff),'Falta la indicación de Zero en '+job)
        await frame()
        check(playing(mode,index)===g&&g.phase==='task','Se interrumpió la tarea de '+job)
        advance(g,()=>g.phase!=='task',240)
        const gates=g.events.filter(e=>e.name==='gate'&&e.job===job&&e.done)
        check(g.phase==='clear'&&g.signed===1&&gates.length===1&&g.file.shots===shots,'Confirmación incorrecta en '+job)
        check(g.file.index===index+1&&!g.file.mistakes,'Avance incorrecto en '+job)
        if(job==='copy')check(g.file.copy,'Falta la copia del taller')
        if(job==='proof')check(g.file.evidence,'Falta el envío a fiscalía')
        await finish(g)
        if(ending){
          check(v.page==='result'&&v.g===g&&ui.querySelector('.record')&&!ui.querySelector('[data-a="next"]'),
            'La repetición debe terminar en el resultado del capítulo')
        }else{
          const next=playing(mode,index+1)
          check(next.entrance&&next.entrance===g.exit?.passage,'Se omitió el paso tras '+job)
        }
        intact()
        completed.push(job)
      }
      for(const [i,job] of [[8,'seal'],[11,'uncouple'],[21,'copy'],[28,'proof']]){
        v.begin(v.checkpoint(i,1),'arcade')
        await automatic('arcade',i,job)
      }
      v.begin(v.checkpoint(1,1),'replay')
      await automatic('replay',1,'doors')
      await automatic('replay',2,'start',true)
      return completed.sort()
    }finally{Storage.prototype.setItem=store}
  })
  assert.deepEqual(checked,['copy','doors','proof','seal','start','uncouple'])
  assert.deepEqual(errors,[])
  console.log('Enlace directo, reintento, dúo, arcade, contrarreloj, repetición y 6 tareas de Zero. Expediente conservado.')
}finally{await browser.close()}
