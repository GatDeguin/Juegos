import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {run} from './test-pulso-webcam.mjs'

// Trayectorias proyectadas al formato de la cámara, ya cuantizadas por Boxing.
// Verifica la transición de demostración a juego y el conteo real de cada mano.
const test=[]
for(const southpaw of [false,true])for(let i=0;i<10;i++){
 for(const body of i<6?[false,true]:[false]){
  const low=i>7||body,side=((i%2)^Number(southpaw))?1:-1
  const {rows}=run(i>>1,side,low,30)
  test.push({id:(body?'bodyDemo':'demo')+i,side,low,southpaw,
    frames:rows.map(r=>Array.from(r.frame))})
 }
}
for(const southpaw of [false,true])for(const hz of [15,20,30,60]){
 const {rows}=run(4,-1,true,hz)
 test.push({id:'liverGuide',side:-1,low:true,southpaw,hz,frames:rows.map(r=>Array.from(r.frame))})
}
const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist']})
try{
 const p=await browser.newPage({offline:true,viewport:{width:1280,height:720}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.addInitScript(()=>{navigator.mediaDevices.getUserMedia=async()=>{throw Error('No camera')}})
 await p.goto(pathToFileURL(process.argv[2]||'docs/Pulso.html').href+'#qa')
 await p.waitForFunction(()=>window.storyTest&&window.pulso)
 const click=a=>p.locator('[data-act="'+a+'"]:visible').first().click({timeout:10000})
 await click('training');await click('punches');await click('webcam');await click('camBack')
 assert.equal(await p.evaluate(()=>pulso.screen),'punches')
 const result=await p.evaluate(test=>{
  const {story,cam}=storyTest,box=story.cam.box
  cam.status='ready';story.cam.failed=false;box.enabled=true
  let sample=null,captures=0
  box.snapshot=()=>{captures++;return sample}
  const act=pulso.activate,step=pulso.advance
  const attempts=[],bad=[]
  for(const {southpaw,id,frames,side,low,hz=30} of test){
   story.options.southpaw=southpaw
   pulso.go('training');act('punches');act(id)
   const count=captures
   for(let j=0;j<50;j++)step()
   const demo=pulso.fight.stats.landed
   for(let j=50;j<75;j++)step()
   if(count!==captures||demo!==1||pulso.fight.stats.landed!==0)throw Error('La demostración tomó entrada o sumó al jugador')
   const f=pulso.fight,b=f.bag,time=b.frame
   sample=null
   step()
   if(!f.lost||time!==b.frame)throw Error('Avanzó sin señal')
   for(const frame of frames){
    sample=frame
    for(let i=0;i<60/hz;i++)step()
   }
   if(id==='liverGuide'&&(!b.dummy||!b.last?.correct||!b.last.onTarget))throw Error('Blanco del muñeco '+hz)
   const info=[id,southpaw,b.last?.technique,b.last?.side,b.last?.high,b.guide.note,f.stats.landed,f.stats.thrown]
   attempts.push(info)
   if(!b.guide.note.startsWith('✓')||!b.camera||b.last?.side!==side||
       b.last?.high===low||f.stats.landed!==1||f.stats.thrown!==1)bad.push(info)
  }
  pulso.go('pause');act('endPractice')
  return {count:attempts.length,bad,screen:pulso.screen,history:localStorage.getItem('pulso.saco.v1')}
 },test)
 console.log(JSON.stringify(result))
 assert.deepEqual(result.bad,[])
 assert.equal(result.count,40)
 assert.equal(result.screen,'punches')
 assert.equal(result.history,null)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
