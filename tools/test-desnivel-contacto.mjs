import assert from 'node:assert/strict'
import {createRace,step,blocks,center,stairs,grade,heading,ramps,clamp} from '../src/desnivel/race.mjs'
import {fitBike,pavement} from '../src/desnivel/contact.mjs'
import {Euler,Vector3} from 'three'

// Rotación independiente en Three.js. Muestreo más denso cerca de las aristas.
function error(r,pose){
  const rotation=new Euler(pose.pitch,pose.yaw,pose.roll,'YXZ')
  const origin=new Vector3(center(r.s)+r.x,pose.y,-r.s)
  const point=new Vector3()
  let worst=0
  for(const z of [.61,-.65]){
    let min=Infinity
    const steps=stairs(r.s)||stairs(r.s+1)||stairs(r.s-1)?900:90
    for(let i=-steps;i<=steps;i++){
      const t=i*Math.PI/(steps*2)
      point.set(0,.37*(1-Math.cos(t)),z+.37*Math.sin(t)).applyEuler(rotation).add(origin)
      min=Math.min(min,point.y-pavement(-point.z,point.x,r))
    }
    worst=Math.max(worst,Math.abs(min))
  }
  return 1000*worst
}
const stats={calle:[],escalones:[],rampa:[],peralte:[]}
for(const bridge of [false,true]){
  const r=createRace()
  let i=0
  while(!r.done&&i<14000){
    const next=blocks.find(([s])=>s>=r.s-1.25&&s<r.s+20)
    const goal=next?(next[1]<0?1:-1)*1.9:bridge&&r.s>=700&&r.s<760?-3:0
    step(r,{turn:clamp((goal-r.x)*.66,-1,1),go:1,brake:0,jump:!bridge&&r.s>=733&&r.s<733.2&&!r.hold},1/120)
    i++
    if(r.air||i%4||bridge&&(r.s<700||r.s>800))continue
    check(r)
  }
  assert.ok(r.done&&!r.falls)
}
for(let s=1060;s<=1145;s+=.37){
  const r={...createRace(),s,x:-3.2,lean:.43,steer:.26}
  r.y=pavement(s,center(s)+r.x,r)
  check(r)
}
function check(r){
  const ramp=ramps.some(d=>r.s>d-5&&r.s<d)||r.s>=736&&r.s<744&&r.x>=-1.45
  const key=stairs(r.s)?'escalones':ramp?'rampa':r.s>1050&&r.s<1158?'peralte':'calle'
  const before={pitch:grade(r.s)+(ramp?.167:0),yaw:-heading(r.s)-r.steer*.12,roll:-r.lean,
    y:r.y+(stairs(r.s)?.036*Math.sin(r.s*12.566):0)}
  const start=JSON.stringify(r),fit=fitBike(r)
  assert.equal(JSON.stringify(r),start)
  stats[key].push([error(r,before),error(r,fit),r.s])
}
for(const [type,rows] of Object.entries(stats)){
  const q=(k,t)=>rows.map(r=>r[k]).sort((x,y)=>x-y)[Math.floor(t*rows.length)]
  const worst=rows.sort((a,b)=>b[1]-a[1])[0]
  console.log(type,rows.length,'p95 mm',q(0,.95).toFixed(2),'→',q(1,.95).toFixed(2),'máximo',worst[1].toFixed(2),'en',worst[2].toFixed(2))
  assert.ok(rows.length>50&&q(1,.95)<3&&q(1,.95)<q(0,.95)&&worst[1]<14)
}
