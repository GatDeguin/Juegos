// Daylight uses the original lake view for fitting and calving for a separate audit.
// It can test wall appearance, not the motion or realism of a wingsuit.
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {run} from './rasante-flight.mjs'
import {describeIce} from './rasante-ice-photo.mjs'

const [name,mode,source]=process.argv.slice(2)
const audit=mode==='--audit',original=audit?source:mode
const label=audit?'calving':'film'
assert(/^[a-z0-9_-]{1,48}$/i.test(name||''))
const dir='qa/rasante/'+name+'/',profile='tools/rasante-'+label+'.json'
const hash=path=>createHash('sha256').update(fs.readFileSync(path)).digest('hex')
const b=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
 const p=await b.newPage({viewport:{width:960,height:540}})
 if(original){
  // Regions chosen from the reference footage alone. Track the standing
  // left wall above the water, avoiding the falling block and splash.
  const sha=hash(original)
  assert.equal(sha,audit?'1a641bec3b11ed9411986861856588b38516b85be16b2efd62df857d464a0635':'f8658309faeb1fd594d70e5a8f73f0c7821bd36f40ec6d3d3a5c2906bf06b987')
  const blank=dir+'index-film.html'
  fs.writeFileSync(blank,'<!doctype html><input type="file"><video muted preload="auto"></video>')
  await p.goto(pathToFileURL(blank).href)
  await p.locator('input').setInputFiles(original)
  const samples=await p.evaluate(async audit=>{
   const url=URL.createObjectURL(document.querySelector('input').files[0])
   const v=document.querySelector('video')
   await new Promise((ok,bad)=>{v.onloadeddata=ok;v.onerror=bad;v.src=url})
   const c=document.createElement('canvas');c.width=112;c.height=144
   const g=c.getContext('2d',{willReadFrequently:true})
   const rows=[]
   const probes=audit?[
    [1,.048,.468,.220,.561],[4,.126,.49,.298,.582],[7,.155,.507,.327,.59],
    [10,.151,.51,.323,.59],[13,.147,.548,.319,.647],[16,.108,.418,.280,.512]
   ]:Array.from({length:13},(_,i)=>[2+i*5,.43,.526,.57,.625])
   for(const [t,u,y,x,v1] of probes){
    await new Promise((ok,bad)=>{v.onseeked=ok;v.onerror=bad;v.currentTime=t})
    const h=v1-y
    g.drawImage(v,u*v.videoWidth,y*v.videoHeight,(x-u)*v.videoWidth,h*v.videoHeight,0,0,c.width,c.height)
    rows.push({t,region:[u,y,x,y+h],pixels:[...g.getImageData(0,0,112,144).data]})
   }
   URL.revokeObjectURL(url)
   return rows
  },audit)
  const records=samples.map(({t,region,pixels})=>({t,region,...describeIce(pixels)}))
  fs.writeFileSync(profile,JSON.stringify({sha,records},null,2)+'\n')
  if(audit)console.log('Referencia guardada',profile)
 }
 const records=JSON.parse(fs.readFileSync(profile)).records
 assert.equal(records.length,audit?6:13)
 const target=records[0].stats.map((_,i)=>records.reduce((sum,r)=>sum+r.stats[i],0)/records.length)
 const probes=audit?[
  [1080,'chase',[.045,.265,.18,.515]],[1180,'pov',[.085,.245,.22,.475]],
  [1290,'chase',[.804,.24,.936,.488]],[1410,'pov',[.053,.29,.207,.539]],
  [1640,'chase',[.348,.292,.417,.52]],[1650,'pov',[.252,.302,.357,.522]]
 ]:[[1115,'chase',[.044,.33,.194,.64]],[1350,'chase',[.78,.27,.934,.55]],
  [1460,'pov',[.058,.29,.24,.551]],[1607,'pov',[.139,.34,.261,.57]],
  [1633,'chase',[.338,.249,.43,.468]],[1660,'pov',[.162,.267,.32,.519]]]
 const {frames}=run('valley')
 const report={profile:hash(profile),target,probes,builds:[],scores:{},realFlight:false}
 for(const [tag,src] of [['A',dir+'base.html'],['B','Rasante-Offline.html']]){
  report.builds.push(hash(src))
  await p.goto(pathToFileURL(src).href+'?qa=1')
  const captures=await p.evaluate(async rows=>{
   __flight.act('ice');await __flight.prepare(false);__flight.act('home')
   const {view}=__flight.current,im=document.querySelector('#world')
   view.resize('high')
   const c=document.createElement('canvas');c.width=112;c.height=144
   const g=c.getContext('2d',{willReadFrequently:true})
   const sheet=document.createElement('canvas');sheet.width=960;sheet.height=810
   const ctx=sheet.getContext('2d')
   const pixels=rows.map(([f,mode,[x,y,u,v]],i)=>{
    view.render(f,mode)
    g.drawImage(im,x*im.width,y*im.height,(u-x)*im.width,(v-y)*im.height,0,0,c.width,c.height)
    const l=i%2*480,t=Math.floor(i/2)*270
    ctx.drawImage(im,l,t,480,270)
    ctx.strokeStyle='#ffc135';ctx.lineWidth=2
    ctx.strokeRect(l+x*480,t+y*270,(u-x)*480,(v-y)*270)
    return [...g.getImageData(0,0,c.width,c.height).data]
   })
   return {pixels,preview:sheet.toDataURL('image/jpeg',.92)}
  },probes.map(([s,mode,region])=>[frames.find(f=>f.s>=s),mode,region]))
  fs.writeFileSync(dir+label+'-'+tag+'.jpg',Buffer.from(captures.preview.split(',')[1],'base64'))
  const mean=arr=>arr.reduce((a,b)=>a+b)/arr.length
  const rows=captures.pixels.map((v,i)=>{
   const error=describeIce(v).stats.map((x,i)=>Math.abs(x-target[i]))
   return {s:probes[i][0],total:mean(error),color:mean(error.slice(0,6)),light:mean(error.slice(6,10)),detail:mean(error.slice(10))}
  })
  const average=Object.fromEntries(['total','color','light','detail'].map(k=>[k,mean(rows.map(r=>r[k]))]))
  report.scores[tag]={rows,average}
  console.log(tag,average)
 }
 assert.deepEqual(report.builds,[hash(dir+'base.html'),hash('Rasante-Offline.html')])
 fs.writeFileSync(dir+label+'.json',JSON.stringify(report,null,2)+'\n')
}finally{await b.close()}
