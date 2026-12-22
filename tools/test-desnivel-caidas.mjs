import assert from 'node:assert/strict'
import fs from 'node:fs'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {incidents} from './desnivel-caidas.mjs'
import {fallFrame,brace,graze,fallSpeed} from '../src/desnivel/fall.mjs'
import {createRace,step,half,fallTime} from '../src/desnivel/race.mjs'
import {riderPose,lengths} from '../src/desnivel/rider.mjs'
import {Vector3} from 'three'

const posture=JSON.parse(fs.readFileSync('src/desnivel/postura.json'))
const scenes=incidents()
for(const [label,{frames,impact}] of Object.entries(scenes)){
  const first=frames[impact]
  assert.equal(first.fall.kind,({left:'wall',fountain:'block'})[label]||label)
  assert.equal(first.reset,fallTime)
  const state=structuredClone(first)
  const events=[]
  let prev=null,delta=0
  while(state.fall){
    const f=fallFrame(state)
    assert.deepEqual(f,fallFrame(state))
    if(prev)delta=Math.max(delta,prev.pilot.distanceTo(f.pilot),prev.bike.distanceTo(f.bike))
    prev=f
    assert.ok(fallSpeed(state)>=0&&fallSpeed(state)<=state.v)
    const pose=brace(riderPose(state,0,new Vector3(),posture),f)
    for(const j of pose.limbs){
      const sizes=[j.shoulder.distanceTo(j.elbow),j.hand.distanceTo(j.elbow),j.socket.distanceTo(j.knee),j.ankle.distanceTo(j.knee)]
      assert.ok(sizes.every((x,i)=>Math.abs(x-lengths[i])<.0002),label+' '+sizes)
    }
    const e=step(state,{turn:-1,go:1,brake:1,jump:true},1/120)
    if(e)events.push(e)
  }
  assert.ok(delta<.35,label+' '+delta)
  assert.deepEqual(events,['slide'])
  assert.equal(state.s,state.gate);assert.equal(state.falls,1)
  assert.equal(state.air,false)
  console.log(label,'recuperación y articulaciones OK',delta.toFixed(3))
}
const scrape={...createRace(),x:half(0)-.432,v:8,vx:2}
for(let i=0;i<60;i++){
  step(scrape,{turn:0,go:0,brake:0},1/120)
  if(i===6)assert.ok(Math.abs(graze(scrape))>.01)
}
assert.equal(scrape.falls,0);assert.equal(graze(scrape),0)
if(process.argv.includes('--physics'))process.exit(0)
const dest='qa/desnivel/caidas/'
fs.mkdirSync(dest,{recursive:true})
const b=await chromium.launch({channel:'chrome'})
try{
  const p=await b.newPage({viewport:{width:1280,height:720},acceptDownloads:true})
  await p.context().setOffline(true)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  const click=id=>p.click('#'+id,{timeout:15000})
  const snap=label=>p.screenshot({path:dest+label+'.jpg',quality:93})
  await p.goto(pathToFileURL('Desnivel-Offline.html').href+'#qa')
  await click('keyboard');await click('stable');await click('pov');await click('practice')
  await p.evaluate(()=>__dh.simulate(()=>({turn:0,go:1,brake:0,jump:false}),743.91))
  await p.waitForFunction(()=>__dh.r.fall?.kind==='drop')
  await p.keyboard.press('Escape')
  assert.equal(await p.evaluate(()=>__dh.page),'pause')
  const t=await p.evaluate(()=>__dh.r.t)
  await click('swap');await click('stable')
  assert.equal(await p.evaluate(()=>__dh.r.t),t)
  await click('resume')
  await p.waitForFunction(()=>__dh.r.falls===1&&!__dh.r.fall&&__dh.r.s<730)
  await p.evaluate(()=>__dh.simulate(r=>({turn:0,go:1,brake:0,jump:r.s>=733&&r.s<734}),794))
  assert.equal(await p.evaluate(()=>__dh.page),'result')
  assert.equal(await p.evaluate(()=>__dh.r.falls),1)
  await click('replay');await click('moment')
  assert.match(await p.textContent('.replayHead'),/ÚLTIMA CAÍDA/)
  await p.locator('#scrub').evaluate(el=>{el.value=757;el.dispatchEvent(new Event('input'))})
  await snap('repeticion')
  const pos=await p.inputValue('#scrub')
  await click('swap');await click('swap')
  assert.match(await p.textContent('#swap'),/POV/)
  await snap('repeticion-pov')
  assert.equal(await p.inputValue('#scrub'),pos)
  await p.setViewportSize({width:390,height:844})
  await snap('vertical')
  await click('moment');await click('moment')
  await p.setViewportSize({width:1280,height:720})
  const [clip]=await Promise.all([p.waitForEvent('download',{timeout:30000}),click('clip')])
  const file=dest+'Caida-Tranvia.'+clip.suggestedFilename().split('.').at(-1)
  await clip.saveAs(file)
  assert.ok(fs.statSync(file).size>50000)
  await click('exit');await click('restart')
  assert.equal(await p.evaluate(()=>__dh.r.falls),0)
  await p.evaluate(()=>__dh.simulate(r=>({turn:0,go:1,brake:0,jump:r.s>=733&&r.s<734}),794))
  await click('replay');assert.equal(await p.isVisible('#moment'),false)
  await p.goto(pathToFileURL(file).href)
  await p.waitForFunction(()=>document.querySelector('video')?.readyState>=2)
  const duration=await p.evaluate(()=>document.querySelector('video').duration)
  assert.ok(duration>7&&duration<10)
  assert.deepEqual(errors,[])
  console.log(file,duration,'s · pausa, cambio de vista, vuelta al control, repetición, exportación y reinicio OK')
}finally{await b.close()}
