// A clean feint changes the observed guard without writing a punch, a
// collision, a new score or a synthetic key to the webcam track.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as physics from '../src/vision/ring.mjs'
import {run} from './test-pulso-webcam.mjs'
const source=readFileSync(new URL('../src/base/pu.js',import.meta.url),'utf8')
let save
const {Yr,zs,hd,dd}=new Function('JuegosTV','matchMedia','localStorage',
  source.slice(source.indexOf('var Ge ='),source.indexOf('var Uh ='))+
  source.slice(source.indexOf('var cd = "pulso.boxing.v1"'),source.indexOf('var jo ='))+
  'return {Yr,zs,hd,dd}')(physics,()=>({matches:false}),{getItem:()=>save,setItem:(k,v)=>{save=v}})
const pose=readFileSync(new URL('../src/ring-poses.js',import.meta.url),'utf8')
const classic=new Function(pose.slice(pose.indexOf('const clamp='),pose.indexOf('function extend('))+'return classic')()
const opts={mode:'arcade',rival:4,seed:46,seconds:30,rounds:1,duel:1,esquina:1,arm3d:1,impulse:1,respuesta:1,cuerpo:1,contacto:1,distancia:1,amague:1,difficulty:1,amarre:1,cobertura:1}
function fight(meta={}){
 const f=new Yr({...opts,...meta});f.resume();f.enemy.duration=300;f.enemy.high=false;return f
}
const key=16384
function ticks(f,n,k=0){while(n--)f.step(k)}
for(const southpaw of [false,true]){
 const f=fight({southpaw}),i=+southpaw
 f.step(key)
 const before=classic(f,f.duel.pose,0)
 ticks(f,5,key)
 const midway=classic(f,f.duel.pose,0)
 assert.ok(midway.arms[i].fist[2]-before.arms[i].fist[2]>.051)
 assert.equal(f.enemy.high,false)
 assert.equal(f.player.side,southpaw?1:-1)
 assert.equal(f.player.stamina,97)
 ticks(f,11,key)
 assert.equal(f.enemy.high,true)
 assert.equal(f.duel.feint.response,1+f.duel.delay)
 assert.equal(f.stats.thrown+f.stats.landed+f.player.points+f.stars,0)
 f.step(4);ticks(f,8)
 assert.equal(f.stats.landed,1)
 const remote=fight({southpaw,amague:undefined})
 remote.step(key);ticks(remote,18)
 assert.equal(remote.player.action,'idle')
 assert.equal(remote.enemy.high,false)
}
for(const defense of [16,32,64,128]){
 const f=fight()
 f.step(key);ticks(f,3);f.step(defense)
 assert.equal(f.player.action,defense===128?'guard':'dodge')
}
// An invisible cancelled gesture cannot deceive the opponent. An
// immediate block takes priority even when both buttons enter together.
for(const early of [0,1,2]){
 const f=fight()
 f.step(key);ticks(f,early);f.step(128);ticks(f,22,128)
 assert.ok(f.duel.feint.cancelled)
 assert.equal(f.duel.feint.response,-Infinity)
 assert.equal(f.enemy.high,false)
}
{
 const f=fight()
 f.step(key|128)
 assert.equal(f.player.action,'guard')
 assert.equal(f.duel.feint.last,-Infinity)
 f.step(0);f.step(key);ticks(f,5)
 const start=classic(f,f.duel.pose,.98)
 f.step(4)
 const end=classic(f,f.duel.pose,.01)
 const separation=Math.hypot(...start.arms[0].fist.map((v,i)=>v-end.arms[0].fist[i]))
 assert.ok(separation<.015,'Corte al soltar el amague '+separation)
}
const repeat=fight({rival:12})
ticks(repeat,55,key)
assert.equal(repeat.duel.feint.last,1)
repeat.step(0);repeat.enemy.high=false;repeat.step(key);ticks(repeat,22)
assert.equal(repeat.duel.feint.response,-Infinity)
const tired=fight()
tired.player.stamina=5;tired.step(key)
assert.equal(tired.duel.feint.last,-Infinity)
let checks=0
for(const hz of [15,20,30,60])for(const southpaw of [false,true]){
 const side=southpaw?1:-1
 const partial=['short','other','both','hold','loss','switch','move','torso','advance','straight','across','lift']
 for(const kind of ['high','body',...partial,1,2,3,4]){
   const f=fight({southpaw})
   const short=partial.includes(kind)
   const rows=run(typeof kind==='number'?kind:0,kind==='other'?-side:side,kind===4||kind==='body',hz,{reach:short?.22:1}).rows
   const sample=rows.map(r=>r.frame.slice())
   const j=southpaw?22:16,k=southpaw?16:22
   const index=sample.findIndex(row=>row[j]-row[7]>.30*1000)
   for(const [i,frame] of sample.entries()){
     if(kind==='both')frame[k]=frame[j]
     if(kind==='move'){
       const delta=frame[j]-frame[7]-221
       for(let n=4;n<=22;n+=3)if(n!==j)frame[n]+=delta
     }
     if(kind==='torso'){
       // Keep the lead fist motionless while the chest and other
       // glove retreat and return together.
       const retreat=frame[j]-sample[0][j]
       for(let n=4;n<=22;n+=3)frame[n]-=retreat
     }
     if(kind==='advance'&&i>0){
       // Step in behind a stationary extended fist. The chest catches
       // up with the hand; the hand itself never returns.
       const advance=Math.max(0,sample[i-1][j]-frame[j])
       for(let n=4;n<=22;n+=3)frame[n]+=advance
     }
     if(kind==='straight'||kind==='across'||kind==='lift'){
       const advance=frame[j]-sample[0][j]
       frame[j-2]=sample[0][j-2]-(kind==='across'?Math.round(1.35*advance*side):0)
       frame[j-1]=sample[0][j-1]+(kind==='lift'?Math.round(1.25*advance):0)
     }
     if(kind==='hold'&&i>index)break
     if(kind==='loss'&&i===index)frame[0]=0
     if(kind==='switch'&&i===index)f.step(0)
     for(let n=0;n<60/hz;n++)f.step(0,frame)
   }
   const intended=kind==='short'||kind==='straight'
   assert.equal(Number.isFinite(f.duel.feint.last),intended,[hz,southpaw,kind].join('/'))
   if(intended){
     assert.ok(Number.isFinite(f.duel.feint.response))
     assert.equal(f.stats.thrown+f.stats.landed+f.player.points+f.stars,0)
   }
   checks++
 }
 // A guard lift plus shoulder rotation can be projected as extra depth.
 // Check the real projector at different distances, including a short jab.
 for(const distance of [1.8,1.95,2.55,3.5,4.5])for(const rotation of [0,.08,.15,.24,.35])
 for(const reach of [0,.22])for(const noise of [0,1.5,2]){
   const f=fight({southpaw})
   const {rows}=run(0,side,false,hz,{distance,rotation,reach,noise})
   for(const {frame} of rows)for(let n=0;n<60/hz;n++)f.step(0,frame)
   const spec=[hz,southpaw,distance,rotation,reach,noise].join('/')
   assert.equal(Number.isFinite(f.duel.feint.last),!!reach,spec)
   assert.equal(Number.isFinite(f.duel.feint.response),!!reach,spec)
   assert.equal(f.stats.thrown+f.stats.landed+f.player.points+f.stars,0,spec)
   checks++
 }
}
let tapes=0
for(const rival of [0,4,7,12,17])for(const camera of [false,true]){
 const s=new zs({...opts,rival})
 const clip=run(0,-1,false,30,{reach:.22}).rows.map(x=>x.frame)
 for(let i=0;i<3000&&!s.done;i++){
   const t=i%115
   const frame=camera&&s.f.state==='fight'?clip[Math.min(clip.length-1,Math.floor(t/2))]:null
   s.tick(frame?0:s.f.state==='count'?128:t===1?key:t===20?4:t===54?2:0,frame)
 }
 assert.ok(s.done)
 save=null;s.commit(hd())
 const tape=hd().replay
 assert.deepEqual(tape,JSON.parse(JSON.stringify(s.tape)))
 assert.ok(dd(tape))
 if(!camera)assert.ok(tape.keys.some(([,val])=>val===key))
 tape.keys[0]=[0,32768];save=JSON.stringify({version:1,replay:tape})
 assert.equal(hd().replay,null)
 tapes++
}
console.log(checks,'secuencias, ambas guardias, respuesta diferida, defensa y',tapes,'repeticiones OK')

// Run full bouts. A repetitive first counter must work before the rival
// has actually seen it twice. An early reply or a level change can still
// land. A saved bout from before this rule must keep its openings.
let bouts=0
for(const rival of Array.from({length:18},(_,i)=>i)){
 for(const answer of ['repeat','alternate','fast','legacy']){
   const session=new zs({...opts,mode:'campaign',difficulty:2,seconds:60,rounds:3,rival,
     corner:true,rhythm:true,holdRise:true,cuentaPropia:1,lectura:answer==='legacy'?undefined:1})
   const f=session.f
   let reply=-1,blocked=0,read=0,answers=0
   let current=false
   while(!session.done&&f.frame<30000){
     let mask=f.state==='count'&&f.down==='player'?128:0
     if(f.state==='fight'){
       if(f.enemy.action==='wind'&&f.enemy.duration-f.enemy.t===12)mask=f.move.dodge
       if(f.frame===reply){
         const cover=f.duel.returning(f)
         current=!!cover
         mask=answer==='alternate'&&cover?.high?8:1
       }
     }
     session.tick(mask)
     for(const e of f.events){
       if(e.kind==='dodge'){
         current=false
         const waiting=f.duel.returning(f)
         if(waiting){
           assert.ok(f.duel.counterRun>=2&&waiting.at>f.frame)
           read++
         }
         reply=f.frame+(answer==='fast'?1:15)
       }
       if(e.kind==='parry'&&current)blocked++
       if(e.kind==='counter'&&current)answers++
     }
   }
   assert.ok(session.done)
   if(answer==='legacy')assert.equal(read,0)
   else {
     assert.ok(read>0)
     if(answer==='repeat')assert.ok(blocked>0)
     else {assert.equal(blocked,0);assert.ok(answers>0)}
   }
   save=null
   session.commit(hd())
   assert.ok(dd(hd().replay))
   bouts++
 }
}
console.log(bouts,'peleas completas grabadas y reproducidas con repetición, cambio de nivel, respuesta rápida y reglas anteriores OK')
