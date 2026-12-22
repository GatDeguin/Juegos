import {chromium} from 'playwright'
import {pathToFileURL,fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {run} from './rasante-flight.mjs'
import {describeRock} from './rasante-photometry.mjs'
import {rockZone,wall,valley} from '../src/rasante/flight.mjs'

const hash=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex')
// Only the two rock faces beside the arch. Exclude ice, sun and pilot.
// YY > 4*XX means that RMS vertical contrast is over twice the horizontal.
export function streaks(rgba,width=1280){
 const lum=i=>.2126*rgba[i*4]+.7152*rgba[i*4+1]+.0722*rgba[i*4+2]
 return [[1100,190,1252,436],[787,220,839,380]].map(([x0,y0,x1,y1])=>{
  let tiles=0,lines=0,total=0
  for(let x=x0;x+16<=x1;x+=16)for(let y=y0;y+16<=y1;y+=16){
   let xx=0,yy=0
   for(let i=x;i<x+16;i++)for(let j=y;j<y+16;j++){
    const k=j*width+i
    xx+=(lum(k+1)-lum(k-1))**2
    yy+=(lum(k+width)-lum(k-width))**2
   }
   if(yy>4*xx)lines++
   total+=Math.max(0,(yy-xx)/Math.max(1,yy+xx))
   tiles++
  }
  return {tiles,lines,fraction:lines/tiles,dominance:total/tiles}
 })
}
export async function inspect(page,file){
 await page.addScriptTag({content:'window.streaks='+streaks.toString()})
 const areas=await page.evaluate(async url=>{
  const im=new Image();im.src=url;await im.decode()
  if(im.width!==1280||im.height!==720)throw Error('Se necesita una toma de 1280 × 720')
  const c=document.createElement('canvas');c.width=1280;c.height=720
  const ctx=c.getContext('2d')
  ctx.drawImage(im,0,0)
  const data=ctx.getImageData(0,0,c.width,c.height).data
  return window.streaks(data)
 },'data:image/jpeg;base64,'+fs.readFileSync(file,'base64'))
 return {hash:hash(file),areas}
}

// Fixed after the initial RSI9 search. This comparison is for reporting only.
// Never select a preset from the El Capitan errors.
const probes=[
 [420,'chase',[.06,.38,.21,.66]], [590,'chase',[.844,.327,.973,.586]],
 [734,'pov',[.113,.312,.255,.613]], [2302,'pov',[.82,.355,.96,.617]]
]
async function audit(name){
 assert(/^[a-z0-9_-]{1,48}$/i.test(name||''))
 const dir='qa/rasante/'+name+'/',profile='tools/rasante-photometry.json'
 const source=4,records=JSON.parse(fs.readFileSync(profile)).records.filter(r=>r.source===source)
 assert.equal(records.length,3)
 const target=records[0].stats.map((_,i)=>records.reduce((v,r)=>v+r.stats[i],0)/records.length)
 const {frames,f}=run('valley')
 assert(f.done&&f.crashes===0)
 // The walls can recede. Keep every recorded pilot pose and flight speed.
 const states=JSON.parse(fs.readFileSync(dir+'states.json'))
 assert(states.length>=18)
 let extraClearance=0
 for(const {s,f:prior} of states){
  const next=frames.find(q=>q.s>=s)
  for(const k of ['s','x','y','speed','roll','tuck','pitch','yaw','t','pass','penalty','arc','reset'])
   assert.equal(next[k],prior[k],k+' cambió en '+s)
  assert(next.gap>=prior.gap-1e-5,'Se estrechó la línea de vuelo en '+s)
  extraClearance=Math.max(extraClearance,next.gap-prior.gap)
 }
 for(const j of [0,1]){
  for(const s of [142,900,1550,1750,2050,3630])assert.equal(rockZone(s,j),0)
  for(let s=0;s<=4000;s+=.5){
   const zone=rockZone(s,j)
   assert(zone>=0&&zone<=1)
   for(const h of [-3.5,0,3.5])assert(Number.isFinite(wall(s,j,h,valley(s))))
  }
 }
 const b=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
 try{
  const p=await b.newPage({viewport:{width:960,height:540}})
  const result={reference:hash(profile),source,probes,states:states.length,extraClearance,shots:{},builds:[]}
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  for(const [tag,file] of [['A',dir+'base.html'],['B','Rasante-Offline.html']]){
   result.builds.push(hash(file))
   const streak=await inspect(p,dir+tag+'-1652-chase.jpg')
   await p.goto(pathToFileURL(file).href+'?qa=1')
   const {samples,preview}=await p.evaluate(async cases=>{
    __flight.act('ice');await __flight.prepare(false);__flight.act('home')
    const {view}=__flight.current
    view.resize('high')
    const c=document.createElement('canvas');c.width=112;c.height=144
    const ctx=c.getContext('2d',{willReadFrequently:true})
    const img=document.querySelector('#world')
    const sheet=document.createElement('canvas')
    sheet.width=560;sheet.height=315*cases.length
    const g=sheet.getContext('2d')
    const samples=cases.map(([frame,mode,[u,v,x,y]],i)=>{
     view.render(frame,mode)
     ctx.drawImage(img,u*img.width,v*img.height,(x-u)*img.width,(y-v)*img.height,0,0,112,144)
     g.drawImage(img,0,i*315,560,315)
     g.strokeStyle='#ffbf36';g.lineWidth=2
     g.strokeRect(u*560,v*315+i*315,(x-u)*560,(y-v)*315)
     g.fillStyle='#0b1019';g.fillRect(14,315*i+12,178,28)
     g.fillStyle='#fff';g.font='bold 14px Arial'
     g.fillText(Math.floor(frame.s)+' m   /   '+(mode==='pov'?'Casco':'Tercera persona'),22,315*i+31)
     return [...ctx.getImageData(0,0,112,144).data]
    })
    return {samples,preview:sheet.toDataURL('image/jpeg',.94).split(',')[1]}
   },probes.map(([s,mode,crop])=>[frames.find(f=>f.s>=s),mode,crop]))
   fs.writeFileSync(dir+'audit-'+tag+'.jpg',Buffer.from(preview,'base64'))
   const errorsByProbe=samples.map(data=>{
    const {stats,clip}=describeRock(data)
    return stats.reduce((v,n,i)=>v+Math.abs(n-target[i]),0)/stats.length+Math.max(0,clip-.012)*500
   })
   const mean=errorsByProbe.reduce((a,b)=>a+b)/samples.length
   assert(Number.isFinite(mean))
   result.shots[tag]={streak,errorsByProbe,mean}
   console.log(tag,streak.areas,errorsByProbe,mean)
  }
  assert.deepEqual(errors,[])
  const limit=.15
  result.passed=result.shots.B.streak.areas.every(r=>r.fraction<=limit)
  fs.writeFileSync(dir+'rock-audit.json',JSON.stringify({...result,limit},null,2)+'\n')
  assert(result.passed,'Rayas horizontales en la pared del arco')
 }finally{await b.close()}
}
if(process.argv[1]===fileURLToPath(import.meta.url))await audit(process.argv[2])
