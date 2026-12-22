import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {webcam,ride} from './desnivel-piloto.mjs'
import fs from 'node:fs'
const dest=process.env.DESNIVEL_QA||'qa/desnivel/rsi/pulso/08/'
fs.mkdirSync(dest,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 for(const web of [false,true]){
  const p=await b.newPage({viewport:{width:1280,height:720}})
  await p.context().setOffline(true)
  p.on('pageerror',err=>{console.error(err);process.exitCode=1})
  await p.goto(pathToFileURL('Desnivel-Offline.html').href+'#qa')
  if(web)await webcam(p)
  const click=id=>p.click('#'+id,{timeout:16000})
  const inspect=async (name,selectors)=>{
   for(const [width,height] of [[390,844],[1280,720]]){
    await p.setViewportSize({width,height})
    await p.evaluate(async()=>{await document.fonts.ready;await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))})
    await p.waitForFunction(()=>document.querySelector('main').getBoundingClientRect().width<=innerWidth+1)
    const bounds=await p.evaluate(ids=>ids.map(id=>document.querySelector(id).getBoundingClientRect().toJSON()),selectors)
    await p.screenshot({path:dest+name+'-'+width+'.jpg',quality:87})
    for(const [i,r] of bounds.entries()){
      assert.ok(r.left>=-1&&r.top>=-1&&r.right<=width+1&&r.bottom<=height+1,name+' '+selectors[i]+' '+JSON.stringify(r))
      for(const q of bounds.slice(i+1))assert.ok(r.right<=q.left+1||q.right<=r.left+1||r.bottom<=q.top+1||q.bottom<=r.top+1,name+' '+JSON.stringify(bounds))
    }
   }
  }
  await click(web?'cam':'keyboard');await click('stable')
  if(!web)await inspect('map',['.selection','.base','.corner'])
  await click('local');await click('party4')
  if(!web)await inspect('names',['.league','.base'])
  const n=web?2:4
  await click('party'+n)
  assert.equal(await p.locator('#racers input:visible').count(),n)
  await p.locator('#racers input').first().fill('Luz <b>Uno</b>')
  await click('launch')
  for(let i=0;i<n;i++){
   assert.equal(await p.textContent('#who'),i?'Piloto '+(i+1):'Luz <b>Uno</b>')
   await click(i%2?'chase':'pov');await click('raceTurn')
   if(web){
    if(i)await click('positionMode')
    await click('continue');await click('go')
   }
   const result=await ride(p,1280,i===0)
   assert.equal(result.page,'result')
   assert.ok(!result.record)
   assert.equal(result.falls,0)
   if(web)assert.deepEqual(await p.evaluate(()=>tracks.map(t=>t.readyState)),Array(i+1).fill('ended'))
   assert.equal(await p.locator('#ranking div').count(),i+1)
   if(i===0){await click('replay');await click('exit')}
   if(i===n-1){
    assert.equal(await p.textContent('#restart'),'REVANCHA')
    assert.equal(await p.textContent('#ranking div:first-of-type span:nth-child(2)'),'Piloto 2')
    if(!web)await inspect('cup',['.result','#ranking','#technique','.base'])
   }
   await click('restart')
  }
  assert.equal(await p.textContent('#who'),'Luz <b>Uno</b>')
  console.log(n,'turnos, cámara',web,'OK')
  await p.close()
 }
}finally{await b.close()}
