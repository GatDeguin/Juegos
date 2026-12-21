import assert from 'node:assert/strict'
import {HeavyBag} from '../src/vision/heavy-bag.mjs'

function strike({speed=4,height=0,angle=0,dx=0,transfer=0,v=0}={}){
  const b=new HeavyBag(),normal=[Math.sin(angle),0,-Math.cos(angle)]
  b.v[2]=v
  b.hit({normal,side:-1,direction:[dx,0,Math.sqrt(1-dx*dx)],speed,transfer,
    point:[.196*normal[0],1.42+height,.825+.196*normal[2]]})
  assert.deepEqual(b.offset,[0,0])
  const {impulse,compression}=b.impact
  b.advance()
  const start=b.v[2],initialTilt=b.omega[0]
  let peak=0,peakTime=0,tilt=0,yaw=0,back=0
  for(let i=2;i<=1200;i++){
    b.advance()
    const d=b.point(.60).map((x,i)=>x-b.anchor[i])
    assert.ok(Math.abs(Math.hypot(...d)-.62)<1e-8)
    if(i===2&&v===0&&angle===0)assert.ok(b.v[2]>start)
    const distance=Math.hypot(...b.offset)
    if(distance>peak){peak=distance;peakTime=i/60}
    if(Math.abs(b.axis[2])>Math.abs(tilt))tilt=b.axis[2]
    back=Math.min(b.offset[1],back)
    yaw=Math.max(yaw,Math.abs(b.twist))
  }
  assert.ok(Math.hypot(...b.offset)<.0001&&b.dents.length===0)
  return {impulse,compression,peak,peakTime,initialTilt,tilt,yaw,back}
}
const cases={
  suave:strike({speed:1.5}),recto:strike(),fuerte:strike({speed:6}),tronco:strike({transfer:.16}),
  alto:strike({height:.34}),bajo:strike({height:-.34}),
  lateral:strike({angle:.81}),roce:strike({angle:1.42}),
  sale:strike({v:.54}),vuelve:strike({v:-.54})
}
const {suave,recto,fuerte,tronco,alto,bajo,lateral,roce,sale,vuelve}=cases
assert.ok(suave.peak<recto.peak&&recto.peak<fuerte.peak&&recto.peak<tronco.peak)
assert.ok(suave.compression<recto.compression&&recto.compression<fuerte.compression)
assert.ok(recto.yaw===0&&lateral.yaw>.1&&roce.impulse<lateral.impulse&&lateral.impulse<recto.impulse)
assert.ok(alto.initialTilt*bajo.initialTilt<0&&fuerte.back<0)
assert.ok(sale.impulse<recto.impulse&&recto.impulse<vuelve.impulse)
console.table(Object.fromEntries(Object.entries(cases).map(([key,row])=>[key,
  Object.fromEntries(Object.entries(row).map(([k,v])=>[k,+v.toFixed(4)]))])))

// Many repeated, asymmetric contacts, no resetting the suspension between hits.
const bag=new HeavyBag()
let reach=0
for(let i=0;i<10800;i++){
  if(i%18===0){
    const p=bag.point(.27*Math.sin(i))
    p[2]-=.196
    bag.hit({normal:[0,0,-1],side:i%36?1:-1,direction:[0,0,1],speed:6,point:p})
  }
  bag.advance()
  reach=Math.max(reach,Math.hypot(...bag.offset))
  assert.ok(bag.dents.length<=2&&Number.isFinite(bag.twist))
}
assert.ok(reach<1.22)
console.log('600 contactos en tres minutos simulados, excursión máxima en metros',reach)

// A waiting glove must cushion the backswing with no second impact.
const returning=new HeavyBag()
const wrist={fist:[0,1.42,.58],elbow:[0,1.24,.24]}
returning.v[2]=-.46
const supported=returning.support(wrist,.093,null,Infinity)
assert.ok(returning.v[2]>-.46&&supported.fist[2]<.55)
assert.equal(returning.dents.length,0)
assert.equal(returning.score,0)
assert.equal(wrist.fist[2],.58)
console.log('Apoyo y frenado pasivo sin impacto ni puntos OK')
