import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {pilot} from './vector02-pilot.mjs'

const web=process.argv.includes('--web')
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--disable-background-networking','--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({offline:true,viewport:{width:1280,height:720}})
 p.setDefaultTimeout(30000)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message.slice(0,220)))
 p.on('console',m=>{if(m.type()==='error'||/GL_INVALID|WebGL: INVALID/.test(m.text()))errors.push(m.text().slice(-230))})
 await p.addInitScript(()=>{
  navigator.mediaDevices.getUserMedia=async()=>{throw Error('Sin cámara')}
  let seed=1337
  Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 })
 await p.goto(pathToFileURL((web?'docs/':'')+'VectorZero-Webcam.html').href+'#qa')
 const btn=key=>p.locator('[data-a="'+key+'"]').click()
 await btn('settings')
 await p.locator('[data-key=volume]').fill('0')
 await btn('back')
 await p.reload()
 await p.waitForFunction(()=>window.vectorTest)
 assert.equal(await p.evaluate(()=>vectorTest.prefs.volume),0)
 await p.evaluate(()=>vectorTest.prefs.quality=2)
 await btn('continue')
 assert.equal(await p.evaluate(()=>vectorTest.page),'play','Despliegue directo')
 assert.ok(await p.evaluate(()=>vectorTest.g.radio?.message&&!document.querySelector('#ui button')),'Radio en el visor')
 await p.waitForFunction(()=>vectorTest.g.phase==='fight')
 const q=await p.evaluate(()=>vectorTest.g.head(vectorTest.g.units[0]))
 await p.mouse.click(1280*q.x,720*q.y)
 await p.waitForFunction(()=>vectorTest.g.file.hits>=1)
 await p.keyboard.down('Space')
 await p.waitForFunction(()=>vectorTest.g.cover>.95&&vectorTest.g.ammo[0]===vectorTest.g.gun.cap)
 await p.keyboard.up('Space')
 await p.keyboard.press('Escape')
 await p.waitForFunction(()=>vectorTest.page==='pause')
 await btn('play')
 await p.waitForFunction(()=>vectorTest.page==='play')
 console.log('Inicio, silencio persistente, tiro, cobertura, recarga y pausa OK')
 // La lógica avanza a pasos fijos. El mundo y sus actores se actualizan en
 // cada cambio de fase, cada disparo y durante la trayectoria de lanzamientos.
 await p.addScriptTag({content:'window.pilot='+pilot.toString()})
 const route=web?2:1
 const file=await p.evaluate(async route=>{
  const v=vectorTest
  // Seguir la misma partida que acabamos de reanudar. La aplicación
  // debe entregar el control en el sector siguiente sin pulsar nada.
  function playing(i){
    if(v.page!=='play'||v.g?.sector.index!==i||document.querySelector('#ui .record,#ui [data-a=next],#ui [data-a=play]'))
      throw Error('Interrupción antes de '+i+' · '+v.page+' · '+v.g?.sector.index)
  }
  let kit,field,kills=0
  for(let i=0;i<30;i++){
    playing(i)
    const g=v.g,w=v.view
    if(i&&g.phase!=='travel')throw Error('Se omitió la entrada al sector '+i)
    if(i>=18&&g.file.route!==route)throw Error('Se cambió la ruta en '+i)
    kills+=g.sector.waves.join('').length
    if(kit&&kit!==w.hand.root)throw Error('Se reconstruyó la mano entre sectores')
    kit=w.hand.root
    let active
    kit.traverse(o=>{
      if(!o.material?.uniforms?.service)return
      const sampler=o.material.uniforms.vzField?.value
      if(!sampler||field===sampler||active&&active!==sampler)throw Error('Sondas de la misión anterior en el arma')
      active=sampler
    })
    if(!active)throw Error('Faltan las sondas del arma')
    field=active
    if(!!w.scene.getObjectByName('Dársena · marea')!==(g.sector.m===6&&g.file.route!==2))
      throw Error('Límite del muelle ausente o en la azotea')
    let was='',task=false
    for(let j=0;j<4500&&g.phase!=='clear'&&g.phase!=='failed';j++){
      if(g.phase==='task')task=true
      g.update(1/60,{aim:{x:.02,y:.031},swap:-1,...window.pilot(g,route,route===2)})
      if(g.phase!==was||j%24===0||g.events.length){
        v.view.render(g,1/60,g.events.splice(0));was=g.phase
      }
    }
    if(g.phase!=='clear'||g.file.index!==i+1||g.file.mistakes)throw Error('Sector '+i+' · '+g.phase+' · '+g.message)
    if(task!==!!g.sector.job||g.file.kills!==kills)throw Error('Falta un objetivo o una oleada en '+i)
    v.paint()
    const record=JSON.stringify(g.file)
    if(g.exit){
      // La cámara debe acercarse al paso real sin aceptar disparos
      // durante la salida ni cambiar el control de reintento.
      for(const f of [.49,.85,1]){
        while(g.transition<f*g.endDelay)g.update(1/120,{fire:true,lost:true})
        v.paint()
        if(v.view.camera.position.z!==g.camera.z||JSON.stringify(g.file)!==record)throw Error('Salida sector '+i)
      }
    }
    if(v.view.gl.getContext().getError()!==0)throw Error('WebGL sector '+i)
    // La mano sale de cuadro justo al terminar. Esto no debe detener el resultado.
    if(i===29){
      Object.defineProperty(v.input,'cam',{get:()=>true})
      const update=v.input.update
      v.input.update=dt=>{update(dt);v.input.lost=true}
      return g.file
    }
    // El callback normal de la aplicación consume el fin de la salida,
    // incluso cuando el sector no tiene un pasillo transitable.
    while(g.transition<=g.endDelay)g.update(1/120,{fire:true,lost:true})
    playing(i)
    await new Promise(requestAnimationFrame)
    playing(i+1)
    const saved=JSON.parse(localStorage.getItem('vz02_case'))
    if(JSON.stringify(g.file)!==record||saved?.index!==i+1||saved.kills!==kills||v.g.file.score!==g.file.score)
      throw Error('No se conservó el avance de '+i)
  }
 },route)
 assert.ok(file.finished&&file.route===route&&file.saved===18&&file.arrests===2&&file.chip==='04'&&file.local&&file.evidence)
 await p.waitForFunction(()=>vectorTest.page==='result')
 assert.equal(await p.locator('h2').innerText().then(t=>t.toLowerCase()),'caso cerrado')
 assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('vz02_case'))),null)
 assert.deepEqual(errors,[])
 console.log(web?'Web':'Portátil','· Ruta',route,'· 30 sectores ·',file.kills,'robots ·',file.saved,'rescates · Caso cerrado')
}finally{await browser.close()}
