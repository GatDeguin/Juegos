// Inspect uninterrupted motion across the two passages, where a single frame
// can hide exposure steps, stale frames and angle-dependent shader glitches.
import fs from 'node:fs'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {run} from './rasante-flight.mjs'

const out=process.env.RASANTE_FRAMES||'qa/rasante/temporal/'
fs.mkdirSync(out,{recursive:true})
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
const issues=[],results=[]
try{
 const p=await browser.newPage({viewport:{width:960,height:540}})
 p.on('pageerror',e=>issues.push(e.message))
 p.on('console',m=>{if(m.type()==='error')issues.push(m.text().slice(-400))})
 await p.goto(pathToFileURL('Rasante-Offline.html').href+'?qa=1')
 await p.evaluate(async()=>{__flight.act('ice');await __flight.prepare(false);__flight.act('home')})
 const subject=fs.existsSync(out+'fit.json')&&JSON.parse(fs.readFileSync(out+'fit.json')).subject
 const full=process.argv.includes('--full')
 const firn=full||subject==='firn'||subject==='daylight'
 const segments=[[1610,false],[1610,true]]
 if(subject==='rock'||firn)segments.push([275,false],[3030,false])
 if(firn)segments.push([1010,false],[3760,false])
 if(full||subject==='daylight')segments.push([1390,false],[1830,false])
 for(const [s,outside] of segments){
  const {frames,dt,f}=run('valley',outside)
  assert(f.done&&!f.crashes&&dt===1/120)
  const start=frames.findIndex(v=>v.s>=s)
  const arc=frames.slice(start,start+240).filter((_,i)=>!(i%2))
  assert(arc.at(-1).s>s+80)
  for(const camera of ['pov','chase']){
   const quality=(camera==='pov')===outside?'lite':'high'
   const stats=await p.evaluate(({arc,camera,quality})=>{
    const {view}=__flight.current,canvas=document.querySelector('#world'),c=document.createElement('canvas')
    c.width=320;c.height=180
    const g=c.getContext('2d',{willReadFrequently:true})
    function shot(f,mode){
     view.render(f,mode)
     g.drawImage(canvas,0,0,c.width,c.height)
     const d=g.getImageData(0,0,c.width,c.height).data,y=new Float32Array(d.length/4)
     let light=0,clip=0,black=0
     for(let j=0;j<y.length;j++){
      const i=j*4,l=.2126*d[i]+.7152*d[i+1]+.0722*d[i+2]
      y[j]=l;light+=l;clip+=l>249;black+=l<6
     }
     return {y,light:light/y.length,clip:clip/y.length,black:black/y.length}
    }
    function delta(a,b){
     let sum=0
     for(let i=0;i<a.y.length;i++)sum+=Math.abs(a.y[i]-b.y[i])
     return sum/a.y.length
    }
    view.resize(quality)
    let last,first,clip=0,black=0,jump=0,worstAt
    const changes=[]
    for(const f of arc){
     const now=shot(f,camera)
     if(!last)first=now
     else{
      changes.push(delta(now,last))
      const step=Math.abs(now.light-last.light)
      if(step>jump){jump=step;worstAt=f.s}
     }
     clip=Math.max(clip,now.clip);black=Math.max(black,now.black)
     last=now
    }
    view.resize(quality==='lite'?'high':'lite')
    shot(arc[60],camera==='pov'?'chase':'pov')
    view.resize(quality)
    changes.sort((a,b)=>a-b)
    return {frames:arc.length,jump,worstAt,clip,black,min:changes[0],p95:changes[Math.floor(.95*changes.length)],
     max:changes.at(-1),replay:delta(first,shot(arc[0],camera))}
   },{arc,camera,quality})
   results.push({s,outside,camera,quality,...stats})
  }
 }
 console.table(results)
 fs.writeFileSync(out+'temporal.json',JSON.stringify(results,null,2))
 assert.deepEqual(issues,[])
 for(const row of results){
  assert(row.frames===120&&row.min>0&&row.max<46&&row.jump<12&&row.replay<.65&&
   row.clip<.035&&row.black<.052,JSON.stringify(row))
 }
}finally{await browser.close()}
