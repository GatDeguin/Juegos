import assert from 'node:assert/strict'
import {Mission} from '../src/vector02/mission.js'
import {checkpoint} from '../src/vector02/case.js'

// Los sectores 7 y 9 permiten probar los dos lanzamientos. En 18 y 13
// está el mando de Zero, de modo que se activa el escudo disparándole.
const neutral={aim:{x:.02,y:.03},swap:-1}
const visible=q=>q.x>=0&&q.x<=1&&q.y>=0&&q.y<=1
function trial(kind,response,hz,reduced){
 const smoke=kind==='smoke',relay=response==='relay',covered=response==='cover'
 const index=relay?(smoke?18:13):(smoke?7:9)
 const g=new Mission(checkpoint(index,1),{reduced})
 const tag=[index,kind,response,hz,reduced?'reducido':'normal'].join(' · ')
 const dt=1/hz
 const tick=input=>g.update(dt,{...neutral,...input})
 let source,warning,p
 for(let j=0;j<12*hz&&!p;j++){
   g.events.length=0
   tick({covered:true})
   const preparing=g.units.filter(u=>u.throwing>0&&u.payload)
   assert.ok(preparing.length<=1,tag)
   if(preparing.length){
     const u=preparing[0]
     assert.ok(u.kind==='guard'&&u.alert&&u.warn>0&&!u.inside&&u.payload===kind,tag)
     if(!source){
       source=u;warning=g.t
       assert.ok(g.events.some(e=>e.name==='danger'),tag+' sin aviso')
     }
     assert.equal(u.id,source.id,tag)
   }
   p=g.events.find(e=>e.name==='throw'&&e.p?.payload)?.p
 }
 assert.ok(source&&p?.thrown&&p.source===source.id&&p.payload===kind,tag+' sin lanzamiento')
 assert.ok(g.t-warning>1&&!source.payload&&!source.throwing,tag)
 assert.ok(g.projectiles.length===1&&g.projectiles[0]===p,tag)
 // A partir de aquí aislar el daño de los disparos siguientes. Se mantiene
 // la patrulla en escena y se conservan colisiones, escudos y civiles.
 for(const u of g.units)if(!u.friend)u.stun=8
 const hp=g.hp,score=g.file.score
 const start=g.t
 let peak=p.y,z=p.z,shot=false
 while(g.projectiles.includes(p)){
   assert.ok(g.t-start<2&&!g.dazzle&&!g.smoke,tag+' vuelo')
   const at=g.flight(p),q=g.mark(p)
   assert.ok(at.z>z&&at.z<0&&at.y>0&&at.y<=3.32&&visible(q),tag+' trayectoria')
   z=at.z;peak=Math.max(peak,at.y)
   if(!shot&&relay&&g.cover<.05){
     assert.ok(g.aux?.resource==='pulse'&&g.trace(g.beacon)?.aux===g.aux,tag)
     tick({aim:g.beacon,fire:true})
     assert.ok(g.aux.used&&g.relay>0,tag)
     shot=true
   }else if(!shot&&response==='intercept'&&p.age>=p.duration*.48){
     assert.equal(g.trace(q)?.p,p,tag+' mira')
     tick({aim:q,fire:true})
     shot=true
   }else tick({covered})
 }
 assert.ok(peak>p.y+.3&&g.hp===hp&&g.reduced===reduced,tag)
 assert.equal(g.file.shots,Number(relay||response==='intercept'),tag)
 if(response==='intercept'){
   assert.ok(shot&&p.age<p.duration&&g.file.intercepts===1&&g.file.score===score+160,tag)
   assert.ok(g.events.some(e=>e.name==='intercept'&&e.p===p),tag)
   for(let j=0;j<2*hz;j++)tick()
   assert.ok(!g.smoke&&!g.dazzle&&!g.events.some(e=>e.name==='deploy'),tag+' detonación tardía')
   return
 }
 assert.ok(p.age>=p.duration&&p.age<p.duration+dt+1e-8,tag)
 const events=g.events.filter(e=>e.name==='deploy')
 assert.equal(events.length,1,tag)
 const [e]=events,blocked=!smoke&&(covered||relay)
 assert.equal(e.payload,kind,tag)
 assert.equal(e.protected,blocked,tag)
 assert.equal(g.cover>.54,covered,tag)
 assert.equal(g.relay>0,relay,tag)
 assert.deepEqual(e.at,{x:p.endX,y:p.endHeight,z:-p.stop},tag)
 const effect=smoke?'smoke':'dazzle',active=g[effect]
 assert.ok(active&&active.age===0&&!(g.smoke&&g.dazzle),tag)
 if(smoke){
   for(const key of ['x','y','z'])assert.equal(active[key],e.at[key],tag)
   assert.equal(g.patrol.flank,Math.sign(e.at.x),tag)
 }else{
   assert.equal(active.power,blocked?0:1,tag)
   assert.ok(visible(active)&&active.x===e.point.x&&active.y===e.point.y,tag)
 }
 const duration=smoke?4.45:blocked?.61:1.48
 assert.equal(active.duration,duration,tag)
 const at=g.t
 while(g[effect]){
   assert.ok(g.t-at<duration+dt&&g.phase==='fight',tag+' duración')
   tick()
 }
 assert.ok(Math.abs(g.t-at-duration)<dt+1e-8,tag+' caducidad')
 assert.equal(g.events.filter(e=>e.name==='deploy').length,1,tag)
 assert.equal(g.hp,hp,tag)
}

let count=0
for(const hz of [30,60,120])for(const reduced of [false,true]){
 for(const kind of ['smoke','flash'])for(const response of ['open','cover','relay','intercept']){
   trial(kind,response,hz,reduced)
   count++
 }
}
console.log('Humo y cegadora · aviso, trayectoria, protección, intercepción y caducidad OK',count)
