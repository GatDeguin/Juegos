// Render actual build(s) offline. Exercise identical time-stamped flights with
// each display combination. This is coverage of the game loop and replay states,
// separate from the real-time, control and cold-start tests.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createHash} from 'node:crypto'
import {buildSync} from 'esbuild'
import {pathToFileURL} from 'node:url'
import path from 'node:path'
import fs from 'node:fs'
import {controls} from './rasante-flight.mjs'
const dir=process.env.RASANTE_FRAMES||'qa/rasante/matrix'
fs.mkdirSync(dir,{recursive:true})
const kit=buildSync({stdin:{contents:"export * from './src/rasante/parachute.mjs';export {replaySample} from './src/rasante/flight.mjs'",resolveDir:process.cwd()},bundle:true,write:false,format:'iife',globalName:'Kit'}).outputFiles[0].text
const b=await chromium.launch({channel:'chrome',args:['--use-angle=d3d11','--mute-audio']})
const report={errors:[],records:[],targets:{}},base={}
try{
 for(const target of ['docs/Rasante.html','Rasante-Offline.html']){
  const label=target.startsWith('docs')?'web':'offline'
  const p=await b.newPage({offline:true,viewport:{width:1152,height:648}})
  p.on('pageerror',e=>report.errors.push(e.message.slice(0,500)))
  p.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(-640))})
  await p.addInitScript(()=>{
   window.requestAnimationFrame=()=>0
   navigator.mediaDevices.getUserMedia=()=>{throw Error('Unexpected permission')}
  })
  await p.goto(pathToFileURL(target).href+'?qa=1')
  await p.evaluate(()=>document.fonts.ready)
  await p.addScriptTag({content:kit})
  report.targets[label]={path:target,sha256:createHash('sha256').update(fs.readFileSync(target)).digest('hex'),browser:b.version()}
  await p.exposeFunction('storeFrame',(key,url)=>fs.writeFileSync(path.join(dir,label+'-'+key+'.jpg'),Buffer.from(url.split(',')[1],'base64')))
  for(const quality of ['high','lite'])for(const light of ['sol','luna']){
   for(const id of ['ice','valley'])for(const type of ['arco','exterior','alta','picada','choque','ladera']){
    const rows=await p.evaluate(async ({quality,light,id,type,driver})=>{
     const q=__flight
     q.act('home')
     if(q.current.quality!==quality){
      q.act('settings')
      for(let n=0;n<3&&q.current.quality!==quality;n++)q.act('quality')
      q.act('home')
     }
     q.act(id)
     const moon=document.querySelector('[data-do=moon]').textContent.includes('Luna')
     if(moon!==(light==='luna')){q.act('moon')}
     await q.prepare(false)
     q.fly()
     const {view,f,lines,pass,history}=q.current,modeViews=['chase','pov']
     const classic=eval('('+driver+')')
     const pixels=document.createElement('canvas')
     pixels.width=64;pixels.height=36
     const ctx=pixels.getContext('2d',{willReadFrequently:true})
     const world=view.engine.domElement
     const draw=(a,m,elapsed=0,sail)=>{
      const held=JSON.stringify(a)
      view.render(a,m,false,elapsed,{sail})
      if(held!==JSON.stringify(a))throw Error('Display changed the flight')
      ctx.drawImage(world,0,0,64,36)
      const data=ctx.getImageData(0,0,64,36).data
      let sum=0,lo=255,hi=0
      for(let k=0;k<data.length;k+=4){
       const y=.213*data[k]+.715*data[k+1]+.072*data[k+2]
       sum+=y;lo=Math.min(lo,y);hi=Math.max(hi,y)
      }
      if(hi-lo<2&&!a.reset&&!a.hit)throw Error('Empty frame '+[a.s,quality,light,m])
      return Math.round(100*sum/(64*36))/100
     }
     if(q.current.quality!==quality)throw Error('Quality')
     while(!f.done&&f.t<140){
      const s=f.s
      let u=classic(s,type==='exterior')
      if(type==='alta')u.dive=0
      if(type==='picada'&&!f.crashes)u.dive=+(s>1860&&s<1880)
      if(type==='choque'&&!f.crashes)u={turn:0,dive:0}
      if(type==='ladera')u=s<2200?{turn:-(s>1560&&s<1620)+ +(s>1838&&s<1894),dive:0}:classic(s)
      q.tick(u)
     }
     if(!f.done)throw Error('No llegó '+type+' '+id+' '+f.s)
     const selected=[...(id==='valley'?[518,1152]:[]),1605,1652,1680,1819,1915,1997,...(id==='valley'?[3180,3500,3900]:[])]
     const stop=lines.failures.at(-1)?.tick
     const records=[]
     for(const m of modeViews){
      const luma=[]
      for(const s of selected){
       const a=history.find(f=>f.s>=s&&!f.reset)
       luma.push([s,draw(a,m)])
       if(id==='valley'&&type==='arco'&&[1652,1915,3180].includes(s)||id==='ice'&&type==='ladera'&&s===1819)
        await storeFrame([quality,light,id,type,m,s].join('-'),world.toDataURL('image/jpeg',.96))
      }
      if(stop){
       for(const t of [stop-2,stop,stop+7,stop+75,stop+121])draw(history[t],m)
       for(const [j,hit] of lines.failures.entries()){
        if(history[hit.tick+75].penalty!==2*(j+1)||history[hit.tick].hit.part!==hit.part)throw Error('Recovery')
       }
      }
      const sail=Kit.newCanopy()
      while(sail.ticks<Kit.finalTick){
       Kit.steer(sail,(sail.ticks>140&&sail.ticks<330)?(m==='pov'?-1:1):0,+(sail.ticks>330&&sail.ticks<510))
       if([9,52,92,132,272,445,972].includes(sail.ticks)){
        draw(f,m,sail.ticks/120,sail)
        if(type==='arco'&&id==='valley'&&sail.ticks===272)await storeFrame([quality,light,'vela',m].join('-'),world.toDataURL('image/jpeg',.96))
       }
      }
      records.push({m,luma,x:sail.x,sail:sail.ticks})
     }
     q.finish()
     const {recap}=q.current
     q.act('moment')
     const replay=q.current.replay
     const clip=history.slice(replay.at,replay.to+1)
     if(clip.length!==241)throw Error('Replay duration')
     if(stop&&!clip.some(a=>a.hit?.part===lines.failures.at(-1).part&&a.hit.t===lines.failures.at(-1).t))throw Error('Missing contact')
     for(const mode of modeViews)for(let i=0;i<240;i+=59)draw(Kit.replaySample(history,replay.at+i+.5),mode)
     q.act('end')
     return {records,trace:view.rayTracing,summary:{s:f.s,t:f.t,ticks:f.ticks,chain:pass.best,clearance:f.best,line:f.arc,penalty:f.penalty,award:recap.verdict.earned,contacts:lines.failures.map(a=>[a.tick,a.part,a.mark]),cut:clip.length}}
    },{quality,light,id,type,driver:controls.toString()})
    const key=id+'-'+type
    if(!base[key])base[key]=rows.summary
    assert.deepEqual(rows.summary,base[key])
    if(['picada','choque'].includes(type))assert.ok(rows.summary.contacts.length>0)
    else assert.equal(rows.summary.contacts.length,0)
    assert.equal(rows.summary.penalty,rows.summary.contacts.length*2)
    if(type==='arco')assert.equal(rows.summary.award,'Arco')
    if(type==='alta')assert.equal(rows.summary.award,'')
    if(type==='ladera'&&id==='ice')assert.equal(rows.summary.award,'Exterior')
    assert.equal(rows.trace,quality==='high')
    for(const r of rows.records){
     assert.equal(r.sail,972)
     assert.ok(r.m==='chase'?r.x>5:r.x< -5)
     report.records.push({label,quality,light,id,type,...rows.summary,...r})
    }
    assert.deepEqual(report.errors,[])
   }
   console.log(label,quality,light,report.records.length)
   fs.writeFileSync(path.join(dir,'matrix.json'),JSON.stringify(report))
  }
  await p.close()
 }
 assert.equal(report.records.length,192)
 report.ok=true
}finally{
 fs.writeFileSync(path.join(dir,'matrix.json'),JSON.stringify(report,null,2))
 await b.close()
}
