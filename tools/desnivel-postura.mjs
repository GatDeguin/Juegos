import fs from 'node:fs'
import {Vector3} from 'three'
import {riderPose,lengths,wheelAngle} from '../src/desnivel/rider.mjs'
import {createRace,step,clamp,blocks} from '../src/desnivel/race.mjs'
import assert from 'node:assert/strict'

const file='src/desnivel/postura.json'
const original=fs.readFileSync(file,'utf8')
const base=JSON.parse(original)
function take(bridge,pace,offset){
  const r=createRace(),list=[]
  for(let i=0;i<14000&&!r.done;i++){
    const block=blocks.find(([s])=>s>=r.s-1.25&&s<r.s+20)
    const goal=block?(block[1]<0?1:-1)*1.9:bridge&&r.s>=700&&r.s<760?-3:offset*Math.sin(r.s*.14)
    step(r,{go:pace,brake:0,turn:clamp((goal-r.x)*.66,-1,1),jump:!bridge&&r.s>=733&&r.s<733.2&&!r.hold},1/120)
    if(i%8===0)list.push({...r})
  }
  assert.ok(r.done&&!r.falls)
  return list
}
function limits(){
  const samples=[]
  for(const brake of [0,.5,1])for(const turn of [-1,0,1])for(let i=0;i<18;i++)
    for(const impact of [0,.85])samples.push({...createRace(),brake,shock:impact,tuck:1-brake,crank:i*Math.PI/9,lean:turn*.65,steer:turn})
  return samples
}
const fit=take(false,1,0),test=[...take(true,.81,.38),...limits()]
const round=n=>+n.toFixed(5)
const distance=(x,a,b)=>Math.max(a-x,x-b,0)
function measure(frames,profile){
  let worst=0,energy=0,collisions=0,floor=10,tooClose=0
  for(const r of frames){
    const whip=r.tram?Math.sin(clamp(r.flight/22)*Math.PI):0
    const frame=new Vector3(0,-r.shock*.16-r.load*.069,0)
    const {limbs}=riderPose(r,whip,frame,profile)
    for(const {shoulder,elbow,hand,knee,ankle,socket} of limbs){
      const chain=[shoulder.distanceTo(elbow),elbow.distanceTo(hand),socket.distanceTo(knee),knee.distanceTo(ankle)]
      for(let i=0;i<4;i++)worst=Math.max(worst,Math.abs(chain[i]-lengths[i]))
      const arm=shoulder.distanceTo(hand)/(lengths[0]+lengths[1])
      const leg=socket.distanceTo(ankle)/(lengths[2]+lengths[3])
      const clear=knee.distanceTo(elbow)
      floor=Math.min(floor,clear)
      if(clear<.17)collisions++
      if(arm<.42||leg<.34)tooClose++
      // Coste explícito de la pose. No es una escala de percepción.
      energy+=distance(arm,.49,.93)**2+distance(leg,.40,.965)**2+
        4*Math.max(.195-clear,0)**2+.055*((arm-.71)**2+(leg-.69)**2)
    }
  }
  return {poses:frames.length,loss:round(energy*500/frames.length),collisions,tooClose,
    minClearance:round(floor),maxStretchMm:round(1000*worst)}
}
const improves=(a,b)=>b.loss<a.loss*.998&&b.collisions<=a.collisions&&b.maxStretchMm<=Math.max(.05,a.maxStretchMm)&&b.tooClose<=a.tooClose
let best=base,current=measure(fit,base)
const result={base,before:current,rounds:[]}
for(const [key,d,lo,hi] of [['height',.025,.95,1.036],['back',.035,.12,.23],['reach',.08,.70,.97],
  ['elbow',.18,.52,1.03],['knee',.055,.085,.245],['height',.015,.95,1.036]]){
  for(const value of [best[key]-d,best[key]+d]){
    const next={...best,[key]:round(clamp(value,lo,hi))}
    const metrics=measure(fit,next)
    const accept=improves(current,metrics)
    result.rounds.push({key,next,metrics,accept})
    if(accept){best=next;current=metrics}
  }
}
const start=measure(test,base),end=measure(test,best)
result.validation={start,end}
result.profile=best
result.accept=improves(start,end)&&end.maxStretchMm<.1&&!end.collisions
console.log(result.before,current,start,end,best,result.accept)
if(process.argv.includes('--aplicar')&&result.accept){
  assert.equal(fs.readFileSync(file,'utf8'),original)
  fs.writeFileSync(file,JSON.stringify(best,null,2)+'\n')
}
if(process.env.DESNIVEL_QA)fs.writeFileSync(process.env.DESNIVEL_QA+'/postura.json',JSON.stringify(result,null,2))
if(!process.argv.includes('--aplicar')){
  for(const row of [result.before,start]){
    assert.ok(row.maxStretchMm<.1&&!row.collisions,'Estiramiento o cruce de articulaciones')
  }
}
for(let s=0;s<1280;s+=.5){
  const ds=(wheelAngle(s)-wheelAngle(s+.5))*.37
  assert.ok(ds>.49999&&ds<.75)
}
