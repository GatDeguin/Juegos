import assert from 'node:assert/strict'
import * as T from 'three'
import {create,step} from '../src/brava/surf.mjs'
import {highlights,shots,shotAt} from '../src/brava/director.mjs'
import {wakeAt} from '../src/brava/break.mjs'
import {rider} from '../src/brava/rider.js'
import {drive,run} from './brava-cases.mjs'

const clean=run()
function ride(kind,mode='normal'){
 const s=create(),history=[{...s}]
 while(!s.done&&!s.failed){
   const i=drive(s,mode),age=s.t-s.released
   if(kind==='early'&&s.t>13&&s.t%13>1.55&&s.t%13<2)i.reach=1
   if(s.air>0){
     i.reach=+(kind==='tap'?age<.11:kind==='early'||age<.79)
     if(kind==='fall')i.low=0
   }
   step(s,i)
   history.push({...s})
 }
 return history
}
const success=run('grab'),brief=ride('tap'),miss=ride('fall')
assert.equal(success.at(-1).grabs,3,'Una bonificación por aterrizaje')
assert.equal(success.at(-1).lines,3)
assert.equal(brief.at(-1).grabs,0)
assert.equal(brief.at(-1).score,clean.at(-1).score)
assert.ok(miss.some(s=>s.held))
assert.equal(miss.at(-1).grabs,0)
assert.equal(miss.at(-1).failed,'Recepción dura')
assert.ok(success.at(-1).score>clean.at(-1).score)
// Starting the gesture early or keeping the key down through impact must never double-count.
for(const mode of ['normal','dificil','reserva']){
 const early=ride('early',mode)
 assert.equal(early.at(-1).grabs,3)
 assert.equal(early.at(-1).landed,3)
 const {first,final}=highlights(early)
 assert.equal(early[final-24].grabs-early[first].grabs,1)
 assert.ok(shots(early,first,final).length)
}
const scene=new T.Group(),pose=rider(scene),deck=scene.getObjectByName('deck'),palm=scene.getObjectByName('touch')
for(const pov of [false,true]){
 let previous,max=0,locked=0,tick=0
 for(const state of success){
   const base=clean[state.tick]
   for(const key of ['x','d','speed','air','landed','touch'])assert.equal(state[key],base[key],key+' @ '+state.tick)
   if(state.touch)assert.equal(state.grip,0)
   if(!state.air)assert.ok(state.grip<.05)
   pose(state,pov,0)
   if(previous&&previous.distanceTo(palm.position)>max){max=previous.distanceTo(palm.position);tick=state.tick}
   previous=palm.position.clone()
   if(state.grip>.999){
     const local=deck.worldToLocal(palm.position.clone())
     assert.ok(local.x>.241&&local.x<.306&&Math.abs(local.y)<.069&&Math.abs(local.z)<.21)
     // Distancia de las cuatro yemas al perfil elíptico de la tabla.
     const fingers=palm.children.filter(o=>o.isGroup)
     assert.equal(fingers.length,4)
     const tips=fingers.map(joint=>{
       const mid=joint.children.find(o=>o.isGroup)
       const end=mid.children.find(o=>o.isGroup).children[0]
       const p=deck.worldToLocal(end.getWorldPosition(new T.Vector3()))
       const u=(1-p.z)/2.18,r=.292*Math.sin((.13+.87*u)*Math.PI)**.64
       const top=.043*Math.sqrt(1-(p.x/r)**2)+.148*u**6+.044*(1-u)**4
       assert.ok(p.y-top>.006&&p.y-top<.013,'Yema fuera del canto')
       return p
     })
     for(let i=1;i<tips.length;i++)assert(tips[i].distanceTo(tips[i-1])>.018)
     // The thumb should reach the underside of the same rail.
     const thumb=palm.getObjectByName('thumb-ip').getObjectByName('pad')
     const p=deck.worldToLocal(thumb.getWorldPosition(new T.Vector3()))
     const u=(1-p.z)/2.18,r=.292*Math.sin((.13+.87*u)*Math.PI)**.64
     const bottom=-.043*Math.sqrt(1-(p.x/r)**2)+.148*u**6+.044*(1-u)**4
     assert.ok(bottom-p.y>.008&&bottom-p.y<.016,'Pulgar fuera del canto')
     locked++
   }
 }
 console.log({pov,max,locked,tick})
 assert.ok(locked>=27&&max<.155)
}
const {first,final}=highlights(success)
const cuts=shots(success,first,final)
assert.deepEqual(highlights(success),{first,final})
assert.equal(final-first,480)
assert.ok(cuts.length)
assert.equal(shotAt(success[first],cuts).pov,false)
assert.ok(success.slice(first,final).some(s=>s.touch&&shotAt(s,cuts).pov))
const landing=success.find(s=>s.tick>first&&s.grabs>success[first].grabs)
assert.ok(landing&&landing.tick<=final-24)
assert.ok(success.slice(first,final).some(s=>s.air&&s.held))
for(const s of success.slice(first,final))if(s.air||s.splash>0)assert.equal(shotAt(s,cuts).pov,false)
assert.deepEqual(shots(success,first,final),cuts)
const launch=success.find(s=>s.air>.45)
assert.ok(wakeAt(launch,3)[2]>.96&&wakeAt(launch,0)[2]===0)
assert.ok(wakeAt(landing,2)[2]===0&&wakeAt(landing,0)[3]===1)
for(let i=60;i<success.length;i+=4){
 const s=success[i],prev=success[i-20]
 assert.ok(Math.abs(wakeAt(s,s.d-prev.d)[0]-prev.x)<1e-8)
}
console.log('Grab, toque breve, caída, estela, cámara y trayectoria OK',{first,final,cuts,landing:landing.tick})
