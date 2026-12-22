import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Boxing} from '../src/vision/boxing.mjs'
import * as physics from '../src/vision/ring.mjs'
const {packPose,unpackPose,sweep,contact}=physics
// Exercise the actual fighter, session and replay code without the DOM.
const source=readFileSync(new URL('../src/base/pu.js',import.meta.url),'utf8')
const {Fight,Session,valid}=new Function('JuegosTV',
  source.slice(source.indexOf('var Ge ='),source.indexOf('var Uh ='))+
  source.slice(source.indexOf('var ud ='),source.indexOf('var jo ='))+
  'return {Fight:Yr,Session:zs,valid:dd}')(physics)

function model({x=0,y=0,z=0,chest=0,left=null,right=null}={}){
  return {head:[x,1.68+y,z],chest:[chest,1.47+y,z-.05],hip:[.55*chest,1+y,z-.09],yaw:0,
    arms:[left,right].map((fist,i)=>fist&&{elbow:[i?.2:-.2,1.28,.08],fist})}
}
const pose=(p,dt=33)=>packPose(model(p),dt)
const origin=pose()
const air=[-.4,1.65,.2],guard=[-.055,1.65,.185]
const fight=(fixedMove=0)=>{
  const f=new Fight({mode:'practice',fixedMove,rival:0,duel:process.argv.includes('--duel')?1:0,arm3d:process.argv.includes('--tracked')?1:0,impulse:process.argv.includes('--impulse')?1:0})
  f.resume()
  return f
}
function incoming(move,after,initial={},start=13){
  const f=fight(move)
  for(let i=0;i<180&&!f.history.length;i++){
    const e=f.enemy
    const moving=e.action==='wind'&&e.duration-e.t<start
    f.step(0,pose(moving?after:initial))
  }
  assert.equal(f.history.length,1)
  const event=f.history[0]
  assert.equal(event.key,0)
  return {zone:event.zone,stats:f.stats,hp:f.player.hp,frame:event.frame}
}
for(let m=0;m<6;m++){
  const hit=incoming(m,{})
  assert.equal(hit.zone,[1,3].includes(m)?'body':'head','sin defensa '+m)
  assert.ok(hit.hp<100)
}
for(const [move,next,first,zone] of [
 [0,{left:guard},{left:guard},'glove'],
 [0,{left:air},{left:air},'head'],
 [0,{right:[.02,1.61,.2]}, {},'glove'],
 [0,{left:[-.15,1.28,.25],right:[.19,1.25,.2]}, {},'head'],
 [0,{x:.32},{},'air'],[0,{x:-.35},{},'air'],[0,{x:.08},{},'head'],
 [0,{z:-.29},{},'air'],[0,{x:.31},{x:.31},'head'],
 [0,{y:-.36},{},'air'],[2,{y:-.36},{},'air'],[5,{y:-.36},{},'air'],
 [1,{x:.32},{},'body'],[1,{chest:-.48,x:-.38},{},'air'],
 [1,{right:[.04,1.34,.19]}, {},'glove']
]){
  const result=incoming(move,next,first)
  assert.equal(result.zone,zone,JSON.stringify({move,next,first,result}))
}
assert.equal(incoming(0,{x:.4},{},1).zone,'head','esquiva tardía')
const line=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
function punch(a,b,{frames=6,open=true,guardHigh=true,right=false,star=false}={}){
  const f=fight()
  f.enemy.high=guardHigh;f.enemy.duration=300
  if(open)f.open=180
  if(star)f.stars=1
  for(let j=0;j<=frames;j++){
    const sample=pose({[right?'right':'left']:line(a,b,j/frames)})
    f.step(0,sample);f.step(0,sample)
  }
  return f
}
const low=[.01,1.27,.68],chin=[.04,1.67,.71],ready=[-.12,1.58,.17]
for(const end of [[-.48,1.67,.74],[.045,1.68,.41],[.03,2.05,.71]]){
  assert.equal(punch(ready,end).stats.landed,0,'fuera de alcance')
}
const clean=punch(ready,chin)
assert.equal(clean.stats.landed,1)
assert.equal(clean.ring.notice.zone,'head')
assert.equal(clean.previous,0)
for(let i=0;i<20;i++)clean.step(0,pose({left:chin}))
assert.equal(clean.stats.thrown,1)
assert.ok(clean.ring.player.arms[0].fist[2]<chin[2],'el guante no atraviesa la cara')
for(let j=1;j<=6;j++)clean.step(0,pose({left:line(chin,ready,j/6)}))
for(let j=1;j<=6;j++)clean.step(0,pose({left:line(ready,chin,j/6)}))
assert.equal(clean.stats.thrown,2,'recoger el puño habilita otro golpe')
const lost=fight()
lost.open=90
lost.step(0,pose({left:ready}))
lost.step(0,pose({}))
lost.step(0,pose({left:chin}))
assert.equal(lost.stats.thrown,0,'reaparecer dentro del blanco no puntúa')
const still=fight()
still.stars=1
for(let i=0;i<24;i++)still.step(0,pose({left:[-.14,1.99,.21],right:[.14,1.99,.21]}))
assert.equal(still.stars,1)
assert.equal(still.stats.thrown,0,'sin especial por levantar ambos puños')
assert.equal(punch(ready,low).ring.notice.zone,'body')
assert.equal(punch([.16,1.6,.17],chin,{right:true}).stats.landed,1)
assert.equal(punch(ready,chin,{open:false}).ring.notice.zone,'glove')
assert.equal(punch(ready,chin,{open:false,guardHigh:false}).stats.landed,1)
assert.equal(punch(ready,chin,{frames:35}).stats.landed,0,'apoyar el puño')
assert.ok(punch(ready,chin,{frames:4}).player.points>punch(ready,chin,{frames:11}).player.points)
const upper=punch([-.12,1.14,.25],chin,{star:true})
assert.equal(upper.stats.specials,1)
assert.equal(upper.ring.notice.technique,1024)
const hook=punch([-.51,1.75,.39],chin)
assert.equal(hook.ring.notice.technique,512)
const arm=model({left:[.075,1.81,.27]})
assert.equal(contact([-.068,1.54,.6],[-.068,1.54,-.05],arm,arm).zone,'arm')
const zero=[0,0,0]
assert.ok(Math.abs(sweep([-1,0,0],[1,0,0],zero,zero,zero,zero,.2).t-.4)<.001)
assert.equal(sweep([-1,.21,0],[1,.21,0],zero,zero,zero,zero,.2),null)
assert.ok(sweep(zero,zero,[-1,.1,0],[-1,-.1,0],[1,.1,0],[1,-.1,0],.11))
const across=model({left:[-.33,1.69,.21]}),end=model({left:[.33,1.69,.21]})
const meeting=contact([0,1.68,.39],[0,1.68,.045],across,end)
assert.equal(meeting.zone,'glove','intercepta entre cuadros')
assert.equal(contact([0,1.68,.39],[0,1.68,.045],end,end).zone,'head','misma postura final, trayectoria distinta')
assert.equal(contact([0,1.68,.39],[0,1.68,.045],model({left:[0,1.68,-.13]}),model({left:[0,1.68,-.13]})).zone,'head','guante detrás de la cara')
console.log('Trayectorias, seis ataques, puños, antebrazo, esquivas de cabeza y torso, alcance, tiempo y potencia OK')

for(const fps of [12,20,30,60,120]){
 const b=new Boxing()
 let time=0
 function sample({lean=0,dip=0,reach=0,side=0,y=.22,x=.32,hold=false,missing=false,high=false}={}){
   const pose=Array.from({length:33},()=>({x:.5,y:.5,z:0,visibility:1}))
   const world=pose.map(o=>({...o}))
   pose[0]={x:.5+lean*.3,y:.24+dip*.3,z:0}
   for(let i=0;i<2;i++){
     const k=i?1:-1,d=side===i?reach:0
     pose[i+11]={x:.5+.15*k+lean*.2,y:.4+dip*.3,z:0}
     pose[i+23]={x:.5+.1*k,y:.78+dip*.3,z:0}
     pose[i+15]={x:.5+.3*k*(i===side?x:.34),y:.4-.3*(high?1:i===side?y:hold?.23:-.24),z:0,visibility:missing?0:1}
     world[i+11]={x:k*.18,y:0,z:0}
     world[i+13]={x:k*.21,y:.22*(1-d),z:-.08-d*.18}
     world[i+15]={x:k*.15,y:0,z:-.18-d*.4}
   }
   pose[19]=pose[15];pose[20]=pose[16];time+=1000/fps
   b.ingest({pose,world,time},1)
   return b.snapshot(time)
 }
 function run(n,task={}){let mask=0;for(let i=0;i<Math.ceil(n*fps);i++)mask=sample(task);return mask}

 if(fps===30){
   for(let n=0;n<4;n++)sample()
   run(.8,{missing:true})
   sample()
   assert.equal(b.base,null,'Las muestras vencidas no completan la calibración')
   assert.equal(b.samples.length,1)
   for(let n=1;n<=11;n++)sample({missing:n===4||n===8})
   assert.ok(b.base,'Una muñeca intermitente no reinicia la guardia')
 }
 const atRest=unpackPose(run(.8))
 assert.equal(atRest.arms.length,2)
 assert.ok(unpackPose(run(.3,{lean:.53})).head[0]>.20)
 assert.ok(unpackPose(run(.3,{dip:.65})).head[1]<1.45)
 assert.ok(!unpackPose(run(.3,{missing:true})).arms[0])
 run(.4)
 const f=fight()
 f.open=120
 f.step(0,b.snapshot(time))
 for(let i=1;i<=Math.ceil(fps*.29);i++){
  const d=Math.min(1,i/(fps*.15))
  f.step(0,sample({reach:d,x:.32*(1-d),y:.22+.34*d}))
 }
 assert.equal(f.stats.landed,1,'recto '+fps+' Hz '+JSON.stringify(b.frame)+' '+JSON.stringify(f.ring.notice))
 assert.equal(b.snapshot(time+360),null)
 time+=560
 const recovered=sample({reach:1})
 assert.equal(recovered[0],0)
 f.step(0,recovered)
 assert.equal(f.stats.thrown,1)
 console.log(fps,'Hz de captura · calibración, oclusión, golpe y pérdida de señal OK')
}

function replay(hz,spatial){
 const game=new Session({rival:1,seconds:30,mode:'arcade',rounds:1,duel:process.argv.includes('--duel')?1:0,arm3d:process.argv.includes('--tracked')?1:0,impulse:process.argv.includes('--impulse')?1:0})
 let credit=0
 while(!game.done){
   credit+=60
   while(credit>=hz&&!game.done){
     const k=game.f.frame%72
     const x=k>24&&k<43?.32:0
     const sample=pose({x,left:line(ready,chin,Math.max(0,1-Math.abs(k-51)/10)),right:k<15?[.07,1.6,.17]:null},17)
     game.tick(spatial?0:k===10?1:k<45?128:0,spatial?sample:null)
     credit-=hz
   }
 }
 const t=game.tape
 t.end=game.f.frame
 t.digest=JSON.stringify([t.end,game.f.player.hp,game.f.enemy.hp,game.f.player.points,game.f.enemy.points,game.f.winner,game.f.reason,game.f.stats,game.f.history])
 assert.equal(valid(JSON.parse(JSON.stringify(t))),true)
 if(spatial){
   assert.equal(t.keys.length,0)
   assert.ok(game.f.stats.landed>0)
   assert.equal(valid({...t,motion:[[3,[1,2]]]}),false)
 }else assert.equal(t.motion,undefined)
 return t.digest
}
for(const spatial of [false,true]){
 const base=replay(60,spatial)
 for(const hz of [30,120])assert.equal(replay(hz,spatial),base)
 console.log(spatial?'3D':'Teclado','· reproducción determinista a 30, 60 y 120 Hz OK')
}
