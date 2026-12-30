import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {join} from 'node:path'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {attempt} from './test-rasante-maniobras.mjs'
import {run} from './rasante-flight.mjs'
import {envelope} from '../src/rasante/flight.mjs'
import {newCanopy,steer,finalTick} from '../src/rasante/parachute.mjs'
const dir=process.env.RASANTE_FRAMES||'qa/rasante/anclajes'
fs.mkdirSync(dir,{recursive:true})
const edition='Rasante-Offline.html'
const hash=createHash('sha256').update(fs.readFileSync(edition)).digest('hex')
const b=await chromium.launch({channel:'chrome',args:['--use-angle=d3d11','--mute-audio']})
const p=await b.newPage({viewport:{width:1152,height:648},offline:true,permissions:[]})
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,175))})
const trace=run('ice'),final=trace.frames.at(-1)
const trail=trace.frames.filter((f,i)=>i%20===0||f.s>=1858&&f.s<1883&&i%2===0)
const frames=trail.map(f=>({f,points:envelope(f)}))
const strikes=['aguja','lengas',...Array.from({length:15},(_,k)=>1630+k)].flatMap(key=>{
 const rows=typeof key==='string'?attempt(key,2).frames:run('ice',false,s=>({turn:+(s>key&&s<key+44),dive:0})).frames
 const i=rows.findIndex(f=>f.hit?.point)
 if(typeof key==='number'&&(i<=0||![6,10].includes(rows[i].hit.index)))return []
 assert(i>0)
 const a=rows[i-1],b=rows[i],at={...a}
 for(const k of ['t','x','y','s','roll','yaw','pitch','tuck','speed'])at[k]=a[k]+b.hit.fraction*(b[k]-a[k])
 at.sphere=envelope(at)[b.hit.index]
 for(const k of ['x','y','s','roll','yaw','pitch','tuck'])assert(Math.abs(at[k]-b.hit.pose[k])<1e-7)
 return {key,at,stopped:b,hit:b.hit}
})
const line=[]
for(const direction of [-1,0,1]){
 const sail=newCanopy()
 while(sail.ticks<finalTick){
  steer(sail,sail.ticks<550?direction:-direction,+(sail.ticks>485&&sail.ticks<=748))
  if((sail.ticks<185&&sail.ticks%2===0)||sail.ticks%8===0||sail.ticks===finalTick)line.push({direction,sail:{...sail}})
 }
}
try{
 await p.addInitScript(()=>{window.requestAnimationFrame=()=>0})
 await p.goto(pathToFileURL(edition).href+'?qa=1')
 const report=await p.evaluate(async({frames,final,line,strikes})=>{
  const q=__flight
  q.act('sound');q.act('ice')
  await q.prepare(false);q.act('home')
  const {view}=q.current
  view.resize('lite')
  const {cam,engine}=view,scene=cam.parent
  const rig=scene.getObjectByName('RS-Piloto'),helmet=rig.getObjectByName('RS-Casco')
  const strings=scene.getObjectByName('RS-Suspentes')
  const hands=[]
  rig.traverse(o=>{if(o.name==='30_glove')hands.push(o)})
  if(hands.length!==2)throw Error('Faltan manos')
  const v=(...a)=>cam.position.clone().set(...a)
  const out={poses:[],canopy:[],strikes:[]}
  // Transform the actual morphed, indexed mesh as the main game does.
  function vertices(mesh){
   const coords=[]
   for(let i=0;i<mesh.geometry.attributes.position.count;i++)coords.push(mesh.getVertexPosition(i,v(0,0,0)).applyMatrix4(mesh.matrixWorld))
   return coords
  }
  function nearest(ps,query){
   let d=Infinity
   for(const pt of ps)d=Math.min(d,pt.distanceToSquared(query))
   return Math.sqrt(d)
  }
  const closest=(p,a,b)=>{
   const ab=b.clone().sub(a)
   const u=p.clone().sub(a).dot(ab)/Math.max(1e-12,ab.lengthSq())
   return a.clone().addScaledVector(ab,Math.max(0,Math.min(u,1)))
  }
  for(const {f,points} of frames){
   view.render(f,'chase',true)
   rig.updateMatrixWorld(true)
   const gloves=hands.map((m,i)=>{
    const [x,y,s,r]=points[i?10:6]
    const center=v(x,y,-s)
    const list=vertices(m)
    const wrist=m.parent.localToWorld(v(0,0,0))
    const tip=m.parent.localToWorld(v(.21,0,0))
    const knuckle=m.parent.localToWorld(v(.103,0,0))
    const finger=nearest(list,center)
    const surface=Math.min(...list.map(pt=>pt.y))
    return {i,r,knuckle:knuckle.toArray(),wrist:wrist.toArray(),tipDelta:tip.distanceTo(center),nearest:finger,bottomDelta:surface-(center.y-r),outside:Math.max(...list.map(pt=>pt.distanceTo(wrist)))-.21}
   })
   const head=helmet.getWorldPosition(v(0,0,0))
   const hp=points[0]
   out.poses.push({t:f.t,s:f.s,roll:f.roll,tuck:f.tuck,gloves,helmetCenter:head.distanceTo(v(hp[0],hp[1],-hp[2]))})
  }
  for(const {key,at,stopped,hit} of strikes){
   const i=hit.index===6?0:1
   const {x,y,s}=hit.point
   view.render(stopped,'chase',true)
   rig.updateMatrixWorld(true)
   const list=vertices(hands[i])
   const target=v(x,y,-s)
   const [cx,cy,cs,r]=at.sphere
   const axis=target.clone().sub(v(cx,cy,-cs)).normalize()
   const extent=Math.max(...list.map(pt=>pt.clone().sub(target).dot(axis)))
   const near=list.reduce((a,b)=>a.distanceTo(target)<b.distanceTo(target)?a:b)
   const local=pt=>rig.worldToLocal(pt.clone())
   const offset=local(target).sub(local(near)).toArray()
   const localAxis=local(target).sub(local(v(cx,cy,-cs))).normalize().toArray()
   out.strikes.push({key,part:hit.part,nearestVertex:nearest(list,target),extent,r,offset,localAxis,station:at.s,gap:at.gap,roll:at.roll})
  }
  let shell,inner=Infinity
  for(const {direction,sail} of line){
   const seconds=sail.ticks/120
   view.render(final,'chase',true,seconds,{sail})
   rig.updateMatrixWorld(true);strings.updateMatrixWorld(true)
   if(!strings.visible)continue
   const geo=strings.geometry
   const vAt=(a,i)=>v(a.getX(i),a.getY(i),a.getZ(i)).applyMatrix4(strings.matrixWorld)
   const segments=Array.from({length:geo.instanceCount},(_,i)=>[vAt(geo.attributes.fromPoint,i),vAt(geo.attributes.toPoint,i)])
   const head=helmet.getWorldPosition(v(0,0,0))
   // A sphere enclosing all shell and visor vertices also encloses every
   // rendered triangle. Rotation and translation do not change its radius.
   if(!shell){
    shell=helmet.children.filter(m=>m.isMesh).flatMap(m=>vertices(m).map(pt=>helmet.worldToLocal(pt)))
    out.shellRadius=Math.max(...shell.map(pt=>pt.length()))
    if(!shell.length)throw Error('Casco vacío')
   }
   const center=Math.min(...segments.map(([a,b])=>{
    const foot=closest(head,a,b),d=head.distanceTo(foot)
    // A plane through the foot, normal to head→foot, separates
    // the entire segment from every vertex when the margin is positive.
    if(d-out.shellRadius<inner){
     const n=helmet.worldToLocal(foot).normalize()
     let support=-Infinity
     for(const pt of shell)support=Math.max(support,n.dot(pt))
     inner=Math.min(inner,d-support)
    }
    return d
   }))
   out.margin=inner
   const grip=geo.instanceCount<geo.attributes.fromPoint.count?null:hands.map((m,i)=>{
    const hand=m.parent.localToWorld(v(.092,-.02,0))
    return hand.distanceTo(segments.at(i-2)[0])
   })
   out.canopy.push({direction,tick:sail.ticks,turn:sail.bank,brake:sail.brake,grip,center,n:geo.instanceCount})
  }
  return out
 },{frames,final,line,strikes})
 const full=report.canopy.filter(t=>t.grip)
 const list=report.poses.flatMap(t=>t.gloves)
 const max=(arr,k)=>Math.max(...arr.map(v=>v[k]))
 const min=(arr,k)=>Math.min(...arr.map(v=>v[k]))
 const summary={poses:report.poses.length,maxDeltaTip:max(list,'tipDelta'),maxDistToMesh:max(list,'nearest'),maxBottomDelta:max(list,'bottomDelta'),minBottomDelta:min(list,'bottomDelta'),helmetCenter:max(report.poses,'helmetCenter'),posesUnderSail:report.canopy.length,withGrips:full.length,maxGripDistance:Math.max(...full.flatMap(t=>t.grip)),closestToHelmetCenter:min(report.canopy,'center'),closestAfterOpening:min(full,'center')}
 summary.shellMargin=report.margin
 console.log(summary,report.strikes.map(t=>[t.key,...[t.nearestVertex,t.extent,...t.offset].map(m=>Math.round(m*1000))]))
 fs.writeFileSync(join(dir,'anclajes.json'),JSON.stringify({hash,summary,errors,...report}))
 assert(report.poses.length>60&&full.length>300)
 assert(summary.maxGripDistance<1e-6)
 assert(summary.closestToHelmetCenter>.16)
 assert(summary.shellMargin>.01)
 assert(report.strikes.length>=10)
 for(const row of report.strikes){
  assert(row.nearestVertex<.03,row.key+' garment')
  assert(Math.abs(row.extent)<.02,row.key+' contact')
 }
 assert.deepEqual(errors,[])
}finally{await b.close()}
