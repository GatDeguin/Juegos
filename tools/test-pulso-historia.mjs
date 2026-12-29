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
  if(localStorage.getItem('pulso.boxing.v1'))return
  localStorage.setItem('pulso.boxing.v1',JSON.stringify({version:1,cleared:4,volume:0,effects:0,music:0}))
  localStorage.setItem('juegos.pu.historia',JSON.stringify({seen:{0:true,1:true,2:true,3:true,4:true}}))
 })
 await p.goto(pathToFileURL(process.argv[2]||'Pulso.html').href+'#qa')
 await p.waitForFunction(()=>window.pulso&&window.storyTest)
 const go=act=>p.locator('[data-act="'+act+'"]').first().click()
 const wait=screen=>p.waitForFunction(s=>pulso.screen===s,screen)
 const initial=await p.evaluate(()=>[pulso.profile.cleared,pulso.profile.volume,pulso.profile.effects,JSON.stringify(storyTest.story.progress)])
 assert.ok(initial[0]===4&&initial[1]>0&&initial[2]>0)
 const home=await p.locator('[data-act="campaign"]').innerText()
 assert.match(home,/continuar historia/i)
 assert.match(home,/4\/18.*Teo/i)
 await go('chapters')
 await wait('chapters')
 assert.equal(await p.locator('[data-act^=chapter]').count(),5)
 await go('chapter4')
 await p.waitForSelector('#cinema:not([hidden])')
 await p.click('#skipBoutFilm')
 await wait('chapters')
 assert.equal(initial[3],await p.evaluate(()=>JSON.stringify(storyTest.story.progress)))
 await go('home')
 const opening=await p.evaluate(()=>new Promise(resolve=>{
   const t=performance.now()
   pulso.activate('campaign')
   const feedback=document.querySelector('#cornerLoading')?.innerText
   requestAnimationFrame(function watch(){
     if(pulso.screen==='fight')resolve([feedback,performance.now()-t,!!document.querySelector('#cornerLoading')])
     else requestAnimationFrame(watch)
   })
 }))
 assert.match(opening[0],/preparando el ring.*Teo/i)
 assert.equal(opening[2],false)
 console.log('Preparación visible al instante, transición (ms)',Math.round(opening[1]))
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
 // Interruption between saving the belt and showing the final scene.
 await p.evaluate(()=>{
   const record=JSON.parse(localStorage.getItem('pulso.boxing.v1'))
   localStorage.setItem('pulso.boxing.v1',JSON.stringify({...record,cleared:18}))
   localStorage.setItem('juegos.pu.historia',JSON.stringify({seen:{17:true},pending:false,finished:false}))
 })
 await p.reload()
 await p.waitForFunction(()=>window.pulso&&window.storyTest)
 assert.match(await p.locator('[data-act=campaign]').innerText(),/epílogo/i)
 await go('campaign')
 await p.waitForFunction(()=>storyTest.story.cut?.end)
 assert.equal(await p.evaluate(()=>storyTest.story.cut.scene.no),18)
 await p.click('#skipBoutFilm')
 await wait('home')
 assert.deepEqual(await p.evaluate(()=>[pulso.profile.cleared,storyTest.story.progress.finished,storyTest.story.progress.pending]),[18,true,false])
 console.log('Recuperación de la última escena sin volver a pelear OK')
 const lesson=await p.evaluate(()=>{
   const trials=[]
   for(const start of [358,433]){
     pulso.start('tutorial',0,0,46)
     const {hud,inputs,fight:f}=pulso
     const markers=[]
     for(let frame=1;frame<580;frame++){
       inputs.keyboard=({196:128,331:32,337:1})[frame]||(frame===start||frame===471?256:0)
       const active=pulso.advance()
       if(f.events.some(e=>e.special||e.kind==='hurt')||!active)
         markers.push([f.frame,hud.lesson,hud.finishAt,f.enemy.action])
       if(!active)break
     }
     inputs.keyboard=0
     trials.push(markers)
   }
   return trials
 })
 assert.deepEqual(lesson,[[[368,3,394,'stun'],[394,4,394,'stun']],[[437,3,null,'hit'],[481,3,507,'stun'],[507,4,507,'stun']]])
 console.log('Tutorial con especial conectado e interrumpido OK')
 const counts=await p.evaluate(()=>{
   const bouts=[]
   for(const rise of [false,true]){
     pulso.start('campaign',4,-1,46)
     const {hud,inputs,fight:f}=pulso
     const drops=[]
     // This chapter has already been seen by the test profile.
     if(storyTest.story.active)document.querySelector('#skipBoutFilm').click()
     for(let frame=1;frame<5000;frame++){
       inputs.keyboard=rise&&f.state==='count'?128:0
       const prev=f.state,active=pulso.advance()
       if(prev!==f.state&&f.state==='count'||!active){
         hud.paint(f,false,false)
         drops.push([f.state,f.reason,document.querySelector('.downCount')?.parentElement.textContent])
       }
       if(!active)break
     }
     inputs.keyboard=0
     bouts.push(drops)
   }
   return bouts
 })
 assert.equal(counts[0][1][1],'KO')
 assert.match(counts[0][1][2],/10 · KO/)
 for(const seq of counts)for(const [i,row] of seq.slice(0,-1).entries()){
   assert.match(row[2],new RegExp('Vega · Caída '+(i+1)+'/3','i'))
   assert.doesNotMatch(row[2],/KO/)
 }
 assert.equal(counts[1].length,3)
 assert.equal(counts[1].at(-1)[1],'TKO')
 await wait('results')
 assert.match(await p.locator('#ui').innerText(),/tres veces/i)
 assert.equal(await p.evaluate(()=>pulso.profile.cleared),18)
 console.log('Una cuenta de diez, dos levantadas y tercera caída por KOT con controles OK')
 assert.deepEqual(errors,[])
}finally{await b.close()}
