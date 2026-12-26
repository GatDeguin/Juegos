import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const label=process.argv[2]||'local',dir='qa/pulso-piel/'
assert.match(label,/^[a-z0-9-]+$/)
mkdirSync(dir,{recursive:true})
const offline=process.argv.includes('--offline'),publicURL=offline?null:process.env.PUB
const file=offline?'Pulso.html':process.env.BASE||'docs/Pulso.html'
const roster=process.argv.includes('--all')?Array.from({length:18},(_,i)=>i):[0,1,6,12]
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const report={errors:[],shots:[]}
try{
 const p=await browser.newPage({viewport:{width:1280,height:720},offline})
 p.on('pageerror',e=>report.errors.push(e.message))
 p.on('console',e=>{if(e.type()==='error'){report.errors.push(e.text().slice(0,900));console.log(e.text().slice(0,610))}})
 await p.goto((publicURL||pathToFileURL(file).href)+'?piel='+Date.now()+'#qa')
 const act=async name=>p.locator('[data-act="'+name+'"]:visible').first().click()
 await p.waitForFunction(()=>!!window.pulso)
 const snap=async (name,pov,quality=1,react=false,rayMode=2)=>{
  const r=await p.evaluate(async({pov,quality,react,rayMode})=>{
   const w=pulso.view,f=pulso.fight,s=storyTest.story
   s.options.pov=pov
   w.rayMode=pulso.profile.rayMode=rayMode
   w.quality=pulso.profile.quality=quality
   await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
   // Hold the render time constant across builds. For the stress frame
   // simulate fatigue and one contact, then restore the live bout.
   const save=[f.frame,f.duel.last,s.stage.fx.clock,w.time,f.enemy.stamina,f.enemy.hp]
   const now=performance.now
   performance.now=()=>1500
   f.frame=60
   f.duel.last=react?{frame:27,force:1.6,side:1,high:true}:null
   if(react){f.enemy.stamina=15;f.enemy.hp=f.enemy.maxHp*.4}
   s.stage.fx.clock=w.time=1
   try{
     w.draw(0,f)
     const canvas=w.renderer.domElement,gl=w.renderer.getContext(),m=w.scene.getObjectByName('Rival · cuadrilátero')
     return {data:canvas.toDataURL().split(',')[1],gl:gl.getError(),view:w.camera.position.toArray(),
       quality,rival:f.opts.rival,player:w.scene.getObjectByName('Vega · cuadrilátero')?.children.find(c=>c.isSkinnedMesh)?.material.name,
       skin:m.children.find(c=>c.isSkinnedMesh)?.material.name,rt:s.stage.rays.u.rtCount.value,arena:w.arenaId,visible:m?.visible,stats:s.stage.fx.lens.stats}
   } finally{performance.now=now;[f.frame,f.duel.last,s.stage.fx.clock,w.time,f.enemy.stamina,f.enemy.hp]=save}
  },{pov,quality,react,rayMode})
  const {data,...m}=r
  console.log(name,m.stats,m.visible,m.gl)
  report.shots.push({name,...m})
  writeFileSync(dir+label+'-'+name+'.png',Buffer.from(data,'base64'))
  assert.equal(m.gl,0);assert.deepEqual(report.errors,[])
  assert.ok(m.visible&&m.stats.calls>0)
  if(!process.env.BASE){
    assert.equal(m.skin,'Piel del rival')
    assert.notEqual(m.player,m.skin)
  }
  if(!rayMode)assert.equal(m.rt,0)
 }
 for(const id of roster){
   await p.evaluate(id=>storyTest.practice(id),id)
   await p.waitForFunction(()=>pulso.fight?.state==='fight')
   await p.evaluate(()=>{const f=pulso.fight;f.opts.fixedMove=0;f.rng=7331;f.ready(60)})
   await p.waitForTimeout(670)
   if(id===0){
     await snap('guardia',2)
     await snap('lateral',0)
     await snap('esfuerzo',2,1,true)
     if(!process.argv.includes('--quick')){
       await snap('eco',2,0,false,0)
       await snap('alto',0,2)
       await snap('auto',2,1,false,1)
       await p.setViewportSize({width:1920,height:1080});await snap('detalle',2,2)
       await p.setViewportSize({width:390,height:844});await snap('movil',2)
       await p.setViewportSize({width:1280,height:720})
     }
   }else await snap('arena'+id,2,2)
   assert.equal(report.shots.at(-1).rival,id)
   if(id===0){
     await p.keyboard.press('j')
     await p.waitForFunction(()=>pulso.fight.stats.thrown>0)
     await p.waitForTimeout(650)
     assert.deepEqual(report.errors,[])
   }
   await act('pause');await act('home')
 }
 if(!process.argv.includes('--quick')){
   await act('training');await act('bagMenu');await act('bag')
   await p.waitForFunction(()=>pulso.fight?.bag?.frame>5)
   assert.equal(await p.evaluate(()=>!!pulso.view.scene.getObjectByName('Rival · cuadrilátero')?.visible),false)
   await p.keyboard.press('j')
   await p.waitForFunction(()=>pulso.fight?.stats.landed>=1)
   assert.deepEqual(report.errors,[])
 }
} finally{
 writeFileSync(dir+label+'.json',JSON.stringify(report,null,2))
 await browser.close()
}
