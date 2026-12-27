import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

// Las decisiones se ensayan con contactos inducidos, sin recalificar la jugada real.
const game=pathToFileURL(process.argv[2]||'Esgrima-Offline.html').href
const b=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await b.newPage({viewport:{width:920,height:570},offline:true})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,600))})
 await p.addInitScript(()=>{let seed=48;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)})
 p.setDefaultTimeout(150000)
 await p.goto(game+'?test&q=0')
 await p.waitForFunction(()=>window.__ready)
 const results=await p.evaluate(()=>{
  const m=__mouse,g=__G
  m.reset();__S.lefty=false;__S.target=5;__S.difficulty=0
  document.getElementById('hud').classList.add('on')
  __resetFoil();g.ai.cool=100
  const measure=[]
  m.keys.KeyW=true
  for(let i=0;i<115;i++){
   if(i===60)m.keys.KeyW=false
   __stepFoil(m,1)
   const t=__player.feet.front
   measure.push({z:t.p.z,lift:t.lift||0})
  }
  const up=__bl[0].up.clone(),start=__bl[0].tip().clone()
  const cloth=__player.m.faR.morphTargetInfluences[0]
  m.keys.KeyQ=true;__stepFoil(m,44)
  const turn=up.angleTo(__bl[0].up),shift=start.distanceTo(__bl[0].tip())
  m.keys.KeyQ=false;m.down=true;__stepFoil(m,30)
  const stretched=__player.m.faR.morphTargetInfluences[0]
  const cases=[]
  for(const [pl,op,priority,parried] of [[false,null,null],[true,true,null],[true,true,'op'],[true,true,'pl','pl']]){
   m.reset();__resetFoil();g.ai.cool=100;__stepFoil(m,86)
   g.hits=[{who:'pl',valid:pl,part:pl?'torso':'head',t:g.t}]
   if(op)g.hits.push({who:'op',valid:op,part:'torso',t:g.t})
   g.priority=priority;g.parried=parried;g.prioT=g.t;g.lockout=g.t;g.state='lockout'
   for(let i=0;i<38;i++)__pasoGuardia()
   cases.push({phase:g.state,score:[...g.score],verdict:document.querySelector('#msgsmall').textContent})
  }
  let slip=0
  for(let i=2;i<measure.length;i++)if(!measure[i-1].lift&&!measure[i].lift)slip=Math.max(slip,Math.abs(measure[i].z-measure[i-1].z))
  __render()
  return {turn,shift,cloth,stretched,slip,cases}
 })
 console.log(results)
 assert.deepEqual(results.cases.map(o=>o.score),[[0,0],[0,0],[0,1],[1,1]])
 assert.ok(results.turn>1&&results.shift<.003&&Math.abs(results.stretched-results.cloth)>.2&&results.slip<.001)
 await p.keyboard.press('h');assert.ok(!(await p.locator('#hud').isVisible()))
 await p.keyboard.press('h');assert.ok(await p.locator('#hud').isVisible())
 const freeze=()=>p.evaluate(()=>[__G.t,__G.clock,...__G.score])
 const state=await freeze()
 await p.keyboard.press('p');assert.ok(await p.locator('#frase section').isVisible())
 await p.keyboard.press('j');assert.ok(await p.locator('#detalle').isVisible())
 await p.locator('#detalle input').focus()
 await p.keyboard.press('End')
 const snap=await p.evaluate(()=>({text:document.querySelector('#datos').textContent,decision:document.querySelector('#fallo').textContent,n:document.querySelector('#detalle input').max}))
 console.log(snap)
 assert.ok(+snap.n>20&&snap.decision.includes('prioridad tuya'))
 await p.keyboard.press('p')
 assert.ok(!(await p.locator('#frase section').isVisible()))
 assert.deepEqual(await freeze(),state)

 assert.deepEqual(errors,[])
}finally{await b.close()}
