import {createRace,step,surface} from '../src/desnivel/race.mjs'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import fs from 'node:fs'
import assert from 'node:assert/strict'

export function incidents(){
  const scenes={}
  for(const [label,s,x,v,turn,go=1,jump=false] of [
    ['block',54,-2.26,18,0],['wall',23,0,18,1],['drop',723,0,17,0],
    ['short',723,0,7,0,0,true],['left',156,0,17,-1],['fountain',511,0,17,0]
  ]){
    const r={...createRace(),s,x,v,y:surface(s,x),t:3,gate:s}
    const frames=[],input={turn,go,brake:0,jump:false}
    let impact=-1
    for(let i=0;i<850;i++){
      input.jump=jump&&r.s>=733&&r.s<733.15&&impact<0
      const event=step(r,input,1/120)
      if(event==='fall'&&impact<0)impact=i
      frames.push({...r})
      if(impact>=0&&i>=impact+142)break
    }
    assert.ok(impact>=0,label)
    assert.equal(frames.at(-1).falls,1)
    assert.ok(!frames.at(-1).fall&&frames.at(-1).s<s+.6)
    scenes[label]={frames,impact}
  }
  return scenes
}
async function inspect(){
  const folder=process.env.DESNIVEL_QA||'qa/desnivel/caidas/'
  fs.mkdirSync(folder,{recursive:true})
  const b=await chromium.launch({channel:'chrome'})
  try{
    const p=await b.newPage({viewport:{width:768,height:432}})
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    await p.context().setOffline(true)
    await p.goto(pathToFileURL('Desnivel-Offline.html').href+'#qa')
    await p.click('#keyboard');await p.click('#start')
    await p.waitForTimeout(1000)
    await p.evaluate(()=>{window.requestAnimationFrame=()=>1})
    await p.waitForTimeout(120)
    for(const [label,{frames,impact}] of Object.entries(incidents())){
      const r=frames[impact]
      console.log(label,impact,r.s,r.y,r.fall.kind)
      for(const mode of ['chase','pov']){
        for(const i of [-1,0,15,34,55,81,109,131,142]){
          const a=await p.evaluate(([state,mode])=>{
            if(__dh.view!==mode)document.querySelector('#swap').click()
            delete __dh.r.fall
            Object.assign(__dh.r,state)
            __dh.simulate(()=>{},0)
            const c=document.querySelector('#world')
            return c.toDataURL('image/jpeg',.89).split(',')[1]
          },[frames[impact+i],mode])
          const frame=Buffer.from(a,'base64')
          assert.ok(frame.length>8400,label+' '+mode+' '+i)
          fs.writeFileSync(folder+label+'-'+mode+'-'+i+'.jpg',frame)
          if(i===55)await p.screenshot({path:folder+label+'-'+mode+'-hud.jpg'})
          assert.deepEqual(errors,[])
        }
      }
    }
  }finally{await b.close()}
}
if(import.meta.url===pathToFileURL(process.argv[1]).href)await inspect()
