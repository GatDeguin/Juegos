import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {ballPhysics,advanceWind,stringResponse} from '../src/tenis-fisica.js'
import {newToss,tossPosition} from '../src/tenis-tecnica.js'

const html=readFileSync('tenis-pov.html','utf8')
const profiles=Object.fromEntries(['duro','arcilla','pasto'].map(name=>{
  const fields=html.match(new RegExp(name+':\\{name:[^}]+'))[0]
  return [name,Object.fromEntries(['restitution','friction','roll'].map(k=>[k,+fields.match(new RegExp(k+':([.0-9]+)'))[1]]))]
}))
const dt=1/240,R=.0335
// Soltar sin introducir un salto en la velocidad. El lanzamiento del
// jugador conserva su ventana más corta y la deriva cambia de mano y lado.
for(const cpu of [true,false])for(const sex of ['f','m'])for(const side of [-1,1])for(const hs of [-1,1]){
 const p={x:.5,z:12*side,hs,side,cpu,rig:{sex}}
 const b={x:p.x-.31*hs,y:1,z:p.z-.18*side}
 const a=newToss(p,b,0,9.81),hit=a.prep+a.duration
 assert.ok(Math.abs(hit-(cpu?1.025:.575))<1e-10)
 if(cpu)assert.equal(hit,a.hitAt)
 else assert.equal(a.hitAt,Infinity)
 const left={}
 tossPosition(a,a.release-1e-8,left,9.81)
 tossPosition(a,a.release,b,9.81)
 for(const key of ['x','y','z','vx','vy','vz'])assert.ok(Math.abs(b[key]-left[key])<.00001)
 tossPosition(a,hit,b,9.81)
 assert.ok(Math.abs(b.y-(sex==='f'?2.45:2.68))<1e-8)
 assert.ok(b.vy<0&&hs*(b.x-p.x)>0&&side*(b.z-p.z)<0)
}
const wind={x:0,z:0,time:0,dir:1.1,base:0}
let court='duro'
const {stepB,simLand}=ballPhysics({radius:R,gravity:9.81,halfLength:11.885,halfWidth:5.485,dt,
 surface:()=>profiles[court],netH:x=>.914+.156*Math.min(1,x*x/40.96),wind})
const energy=s=>(s.vx**2+s.vy**2+s.vz**2)/2+R**2*(s.wx**2+s.wy**2+s.wz**2)/3+9.81*s.y
const shot={x:0,y:.1,z:4,vx:0,vy:-7,vz:22,wx:65,wy:0,wz:0}
const reply=u=>stringResponse({u,v:0},shot,1,24,175,0)
assert.ok(reply(.1).speed<reply(0).speed)
assert.equal(reply(.1).slice,-reply(-.1).slice)
assert.ok(reply(.1).top<reply(0).top)
function path(initial,h=dt,events=1){
 const b={...initial},air={...wind},contacts=[]
 for(let i=0;i<1800*dt/h;i++){
  advanceWind(air,h)
  let left=h
  for(let j=0;left>1e-10;j++){
   assert.ok(j<4,'contacto atrapado')
   const ev=stepB(b,left,air)
   left=b.remaining
   if(ev)contacts.push({...b,ev,t:(i+1)*h-left})
   if(contacts.length===events||b.rolling||ev===4)return contacts
  }
 }
 throw Error('sin evento')
}
const surfaces={}
let checks=0,err=0
for(court of Object.keys(profiles)){
 const [b]=path(shot)
 assert.equal(b.ev,1)
 surfaces[court]={up:+b.vy.toFixed(4),pace:+b.vz.toFixed(4)}
 for(const vz of [-27,-6,.2,4,31])for(const wx of [-360,-150,0,75,312])for(const vy of [-13,-3,-.42,-.06]){
  const s={...shot,y:R,vx:7,wz:-68,wy:125,vz,wx,vy}
  const before=energy(s)
  assert.equal(stepB(s,dt),1)
  assert.ok(energy(s)<=before+.00001)
  if(s.rolling){
   for(let i=0;i<240;i++){
    const last=energy(s)
    stepB(s,dt)
    assert.ok(energy(s)<=last+.00001)
   }
  }
  checks++
 }
 for(const wx of [-275,0,190]){
  const s={...shot,x:.4,y:1.44,z:3,vx:-2,vz:11,vy:.8,wx,wy:54,wz:-20}
  const a=path(s,dt,2),ref=path(s,dt/16,2)
  for(let i=0;i<2;i++){
   assert.equal(a[i].ev,1)
   err=Math.max(err,Math.hypot(a[i].x-ref[i].x,a[i].z-ref[i].z))
  }
 }
}
assert.ok(surfaces.pasto.up<surfaces.duro.up&&surfaces.duro.up<surfaces.arcilla.up)
assert.ok(surfaces.pasto.pace>surfaces.duro.pace&&surfaces.duro.pace>surfaces.arcilla.pace)
assert.ok(err<.001,err)
const roll=wx=>path({...shot,vz:6,wx})[0].vz
assert.ok(roll(-150)<roll(0)&&roll(0)<roll(200))
const tape={x:0,y:.929,z:.03,vx:1,vy:-.3,vz:-18,wx:0,wy:0,wz:0}
assert.equal(path(tape)[0].ev,3)
assert.equal(path({...tape,y:.82})[0].ev,2)
assert.equal(path({...tape,y:.99})[0].ev,1)
const falls=path({...tape,y:1.04,z:0,vx:0,vz:0,vy:-1})
assert.equal(falls[0].ev,3)
let cords=0
for(const speed of [.25,4,18,46])for(const spin of [-160,0,256])for(let i=0;i<12;i++){
 const b={...tape,y:.905+i*.0035,z:.061,vz:-speed,wx:spin,vy:0}
 const a=path(b)[0],mirror=path({...b,z:-b.z,vz:speed,wx:-spin})[0]
 assert.equal(a.ev,mirror.ev);assert.ok(Math.abs(a.vz+mirror.vz)<1e-7)
 assert.ok(energy(a)<energy(b)+.0001)
 if(a.ev===3)cords++
}
assert.ok(cords>85)
let deviation=0
for(wind.base of [0,2.6,5.8])for(const wx of [-240,0,145]){
 advanceWind(wind,0)
 const b={...shot,y:1.7,z:11.5,vx:2,vz:-21,vy:4.4,wx}
 const {x,z}=simLand(b.x,b.y,b.z,b.vx,b.vy,b.vz,{x:wx,y:0,z:0},{})
 const [a]=path(b)
 assert.equal(a.ev,1)
 deviation=Math.max(deviation,Math.hypot(a.x-x,a.z-z))
}
assert.ok(deviation<1e-8)
// Reproducir en vertical la altura de caída que usa la ITF, desde la
// base de la pelota. El cemento del juego aproxima el bloque rígido.
court='duro';wind.base=0;advanceWind(wind,0)
const drop={...shot,y:2.54+R,vz:0,vy:0,wx:0}
const rebound=path(drop)[0]
while(rebound.vy>0)stepB(rebound,dt)
console.log('Rebote vertical en cemento (m)',rebound.y-R)
assert.ok(rebound.y-R>=1.35&&rebound.y-R<=1.47)
console.log({surfaces,checks,cords,maxDistanceVs3840Hz_mm:err*1000,forecastError_m:deviation})
