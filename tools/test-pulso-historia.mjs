import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await b.newPage({viewport:{width:960,height:540},offline:true})
 p.setDefaultTimeout(100000)
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,150))})
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,180))})
 await p.addInitScript(()=>{
  navigator.mediaDevices.getUserMedia=async()=>{throw Error('sin cámara')}
  localStorage.setItem('pulso.boxing.v1',JSON.stringify({version:1,cleared:4,volume:0,effects:0,music:0}))
  localStorage.setItem('juegos.pu.historia',JSON.stringify({seen:{0:true,1:true,2:true,3:true,4:true}}))
 })
 await p.goto(pathToFileURL(process.argv[2]||'Pulso.html').href+'#qa')
 await p.waitForFunction(()=>window.pulso&&window.storyTest)
 const go=act=>p.locator('[data-act="'+act+'"]').first().click()
 const wait=screen=>p.waitForFunction(s=>pulso.screen===s,screen)
 const initial=await p.evaluate(()=>[pulso.profile.cleared,pulso.profile.volume,pulso.profile.effects,JSON.stringify(storyTest.story.progress)])
 assert.ok(initial[0]===4&&initial[1]>0&&initial[2]>0)
 await go('chapters')
 await wait('chapters')
 assert.equal(await p.locator('[data-act^=chapter]').count(),5)
 await go('chapter4')
 await p.waitForSelector('#cinema:not([hidden])')
 await p.click('#skipBoutFilm')
 await wait('chapters')
 assert.equal(initial[3],await p.evaluate(()=>JSON.stringify(storyTest.story.progress)))
 await go('home')
 await go('campaign')
 await wait('fight')
 console.log('reanudación',await p.evaluate(()=>[pulso.fight.foe.name,pulso.profile.cleared,storyTest.story.active]))
 await p.evaluate(()=>{
  const f=pulso.fight
  if(f.foe.name!=='Teo'||storyTest.story.active)throw Error('retorno')
  for(let i=0;i<2;i++){
   f.fall('player')
   for(let j=0;j<280&&f.state==='count';j++){f.timer++;f.counting(128,j%2?128:0)}
   if(f.state!=='fight')throw Error('incorporación '+f.state)
  }
  window.poses=[]
  function watch(){
    const v=storyTest.fallPose
    if(v)poses.push(v.player.t)
    if(pulso.screen==='fight')requestAnimationFrame(watch)
  }
  requestAnimationFrame(watch)
  f.fall('player')
 })
 await wait('results')
 const outcome=await p.evaluate(()=>[pulso.fight.reason,pulso.fight.player.roundDrops,pulso.profile.cleared,poses.length,Math.max(...poses),document.querySelector('#ui').innerText.slice(0,450)])
 console.log(outcome)
 assert.deepEqual(outcome.slice(0,3),['TKO',3,4])
 assert.ok(outcome[3]>3&&outcome[4]>=37&&outcome[5].includes('tres veces'))
 // Lectura de todas las escenas desbloqueadas en un perfil temporal.
 const chapters=await p.evaluate(()=>{
   pulso.go('home')
   pulso.profile.cleared=18
   const s=storyTest.story
   s.progress.finished=true
   const before=JSON.stringify(s.progress)
   pulso.activate('chapters')
   const rows=[]
   for(let i=0;i<=18;i++){
     pulso.activate('chapter'+i)
     rows.push([s.cut.scene.no,s.cut.scene.title,s.cut.scene.lines.length])
     document.querySelector('#skipBoutFilm').click()
   }
   if(before!==JSON.stringify(s.progress))throw Error('cambio de progreso')
   return rows
 })
 console.log('capítulos',chapters.length,'líneas',chapters.reduce((s,x)=>s+x[2],0),chapters.at(-1))
 assert.deepEqual(chapters.map(x=>x[0]),Array.from({length:19},(_,i)=>i))
 await p.evaluate(()=>{pulso.go('home');pulso.profile.cleared=17;storyTest.story.progress.finished=false;storyTest.story.progress.seen[17]=true;storyTest.start(17);pulso.fight.end('player','PTS')})
 await p.waitForFunction(()=>storyTest.story.cut?.end)
 await p.click('#skipBoutFilm')
 await wait('results')
 assert.deepEqual(await p.evaluate(()=>[pulso.profile.cleared,storyTest.story.progress.finished,storyTest.story.progress.pending]),[18,true,false])
 console.log('epílogo y victoria verificados')
 assert.deepEqual(errors,[])
}finally{await b.close()}
