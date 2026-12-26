// Offline, deterministic capture. Frames are genuine browser output at matched input times.
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const [source='Nacar.html',out='qa/nacar/inmersion/nueva',video='0']=process.argv.slice(2)
const b=await chromium.launch({channel:'chrome'})
fs.mkdirSync(out,{recursive:true})
const p=await b.newPage({viewport:{width:1280,height:720},offline:true})
const errors=[],positions={}
p.on('pageerror',e=>errors.push(e.message))
p.on('console',m=>{if(m.type()==='error'||m.type()==='warning')errors.push(m.text().slice(0,490))})
await p.addInitScript(()=>{
  localStorage.setItem('nacar.quality','high')
  let now=0,id=0,q=new Map()
  performance.now=()=>now
  window.requestAnimationFrame=f=>{q.set(++id,f);return id}
  window.cancelAnimationFrame=k=>q.delete(k)
  const anims=new Map()
  window.advance=(count,index)=>{
    for(let j=0;j<count;j++){
      const g=diveState().game
      const goal=g.objects.find(o=>o.kind==='pearl'&&!o.done)
      if(goal){
        const {x,y}=goal
        const ev=new PointerEvent('pointermove',{isPrimary:true,pointerId:1,clientX:1280*(.5+x/3.8*.4),clientY:720*(.5-y/2.35*.4)})
        document.getElementById('ocean').dispatchEvent(ev)
      }
      now+=1000/30
      const all=q
      q=new Map()
      for(const fn of all.values())fn(now)
      for(const a of document.getAnimations()){
        if(!anims.has(a)){anims.set(a,now);a.pause()}
        a.currentTime=now-anims.get(a)
      }
    }
    const {x,y,time,distance,pearls,depth,zone}=diveState().game
    return {x,y,time,distance,pearls,depth,zone}
  }
})
try{
  await p.goto(pathToFileURL(source).href+'?qa')
  await p.evaluate(async()=>{await document.fonts.ready;for(const a of document.getAnimations()){a.pause();a.currentTime=3400}})
  await p.screenshot({path:out+'/menu.jpg',quality:94})
  await p.evaluate(()=>document.getElementById('manual').click())
  await p.waitForFunction(()=>diveState().state==='play',null,{polling:25,timeout:30000})
  await p.mouse.move(768,400)
  await p.mouse.down()
  const screens={24:'umbral',56:'jardin',89:'primera',108:'manta',129:'medusa',175:'pasaje',228:'tortuga',287:'arco',324:'coral',382:'corriente',443:'arcos',522:'cardumen',596:'descenso',665:'fosa',733:'profundo',772:'final'}
  const clips={entrada:12,canal:276,fosa:630}
  for(const s in clips)if(video==='1')fs.mkdirSync(out+'/'+s,{recursive:true})
  let current=0
  for(let i=1;i<=775;i++){
    const name=screens[i],clip=video==='1'&&Object.keys(clips).find(k=>i>=clips[k]&&i<clips[k]+144)
    if(!name&&!clip&&i%20!==0)continue
    const pose=await p.evaluate(([n,i])=>advance(n,i),[i-current,i])
    current=i
    if(clip)await p.screenshot({path:out+'/'+clip+'/'+String(i-clips[clip]).padStart(3,'0')+'.jpg',quality:92})
    if(name){
      positions[name]=pose
      await p.screenshot({path:out+'/'+name+'.png'})
      console.log(name,pose.pearls,pose.distance.toFixed(2))
    }
  }
  fs.writeFileSync(out+'/tomas.json',JSON.stringify({positions,clips,screens,errors},null,1))
  assert.deepEqual(errors,[])
  assert.equal(positions.final.pearls,8)
}finally{await b.close()}
