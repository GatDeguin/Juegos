import {clips} from './clips.mjs'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
import {Boxing} from '../../src/vision/boxing.mjs'
import {shoulderAt} from '../../src/vision/arm.mjs'
import {HeavyBag} from '../../src/vision/heavy-bag.mjs'
import * as physics from '../../src/vision/ring.mjs'
const {Tracking}=new Function('module',buildSync({entryPoints:['src/vision/tracking.ts'],bundle:true,write:false,format:'cjs'}).outputFiles[0].text+';return module.exports')({})
const source=readFileSync('src/base/pu.js','utf8')
const Fight=new Function('JuegosTV',source.slice(source.indexOf('var Ge ='),source.indexOf('var Uh ='))+'return Yr')({...physics,HeavyBag})
const folder=process.env.VIDEO_QA||'qa/pulso-rsi'
function measure({id:name,marks=[],quiet=[],seconds,fps,reserve}){
 const start=0,end=seconds*fps
 const input=JSON.parse(readFileSync(folder+'/'+name+'.json')).slice(start,end)
 const track=new Tracking({videoWidth:640,videoHeight:360})
 const box=new Boxing()
 const rows=[],hits=[]
 assert.equal(input.length,end,name)
 const create=mode=>{
   const f=new Fight({mode,fixedMove:0,rival:0,duel:1,arm3d:1,impulse:1,esquina:1,respuesta:1})
   f.resume();f.enemy.high=false;f.open=5000;f.enemy.duration=5000
   return f
 }
 const fights=['bag','practice'].map(create)

 for(const [j,data] of input.entries()){
  const i=j+start
  const {time}=data
  track.ingest(data,time+25)
  box.ingest(data,16/9,1,track)
  const frame=box.snapshot(time)
  const row={i,time,frame,ok:data.pose?1:0,arms:[],hits:[]}
  rows.push(row)
  if(!frame)continue
  const p=physics.unpackPose(frame)
  row.arms=p.arms.map((arm,k)=>{
    if(!arm)return null
    const sh=shoulderAt(p,k?1:-1)
    const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))
    assert.ok(Math.abs(dist(sh,arm.elbow)-.326)<.003,'Húmero '+i)
    assert.ok(Math.abs(dist(arm.fist,arm.elbow)-.391)<.003,'Antebrazo '+i)
    return Math.round((arm.fist[2]-sh[2])*1000)
  })
  const step=t=>Math.round(t*.06)
  for(const [m,f] of fights.entries()){
   for(let tick=0;tick<(input[j+1]?step(input[j+1].time)-step(time):1);tick++){
    const last=f.stats.thrown
    f.step(0,frame)
    const h=m?f.ring?.notice:f.bag.last
    if(f.stats.thrown!==last&&h){
      const hit=[m?'R':'B',i,h.side>0?'D':'I',h.zone,Math.round((h.power||0)*100)]
      hits.push(hit);row.hits.push(hit)
    }
   }
  }
 }
 const totals={id:name,reserve:Boolean(reserve),frames:end,first:rows.find(r=>r.frame)?.i??null,
   tracked:rows.filter(r=>r.frame?.[1]===3).length,marked:marks.length,extended:0}
 const peaks=marks.map(mark=>{
   const i=Math.abs(mark),side=Number(mark>0)
   const mm=Math.max(...rows.slice(Math.max(0,i-4),i+5).map(r=>r.arms[side]||0))
   if(mm>=540)totals.extended++
   return {mark,mm}
 })
 for(const mode of ['B','R']){
   const list=hits.filter(h=>h[0]===mode&&h[3]!=='air')
   const unused=new Set(list)
   let contacts=0
   for(const peak of peaks){
     const hit=list.filter(h=>unused.has(h)&&h[2]===(peak.mark>0?'D':'I')&&Math.abs(h[1]-Math.abs(peak.mark))<=5)
       .sort((a,b)=>Math.abs(a[1]-Math.abs(peak.mark))-Math.abs(b[1]-Math.abs(peak.mark)))[0]
     if(hit){unused.delete(hit);contacts++;peak[mode]=hit[3]}
   }
   totals[mode]={contacts,all:list.length,quiet:list.filter(h=>quiet.some(([s,e])=>h[1]>=s&&h[1]<=e)).length}
 }
 console.log(name,totals.tracked+'/'+end,'extensión',totals.extended+'/'+marks.length,'bolsa',totals.B,'ring',totals.R)
 writeFileSync(folder+'/'+name+'-'+label+'.json',JSON.stringify(rows))
 return {...totals,peaks,hits}
}
const [label,reference]=process.argv.slice(2)
const file=s=>{
 assert.match(s,/^[a-z0-9_-]+$/i)
 return folder+'/scores-'+s+'.json'
}
const output=file(label)
const tests=['test-pulso-reach','test-boxeo','test-bolsa','test-pulso-duel','test-pulso-impact']
for(const test of tests)execFileSync(process.execPath,['tools/'+test+'.mjs','--duel','--tracked','--impulse'],{windowsHide:true})
const digest=createHash('sha256').update(JSON.stringify(clips))
for(const {id} of clips)digest.update(readFileSync(folder+'/'+id+'.json'))
const key=digest.digest('hex')
const report={key,tests,results:clips.map(measure),regressions:[]}
if(reference){
 assert.notEqual(label,reference)
 const base=JSON.parse(readFileSync(file(reference)))
 assert.equal(base.key,key,'Las entradas o ventanas cambiaron. Volvé a medir la referencia.')
 for(const [i,r] of report.results.entries()){
   const b=base.results[i]
   if(r.extended<b.extended||r.tracked<b.tracked)report.regressions.push(r.id+' alcance o cobertura')
   for(const m of ['B','R']){
     if(r[m].quiet>b[m].quiet)report.regressions.push(r.id+' contacto en reposo '+m)
     if(r[m].contacts<b[m].contacts)report.regressions.push(r.id+' contacto en ventana '+m)
   }
 }
}
writeFileSync(output,JSON.stringify(report,null,2)+'\n')
assert.deepEqual(report.regressions,[],'Investigar regresiones antes de promover la candidata')
