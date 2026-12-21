// Kinematics are checked without a renderer, with the same 60 Hz controls as browser QA.
import * as T from 'three'
import assert from 'node:assert/strict'
import {rider} from '../src/brava/rider.js'
import {run} from './brava-cases.mjs'
import {boardMotion,rideHeight,lipPoint} from '../src/brava/break.mjs'
import {shape,contact} from '../src/brava/surf.mjs'

const scene=new T.Group(),pose=rider(scene)
const deck=scene.getObjectByName('deck'),palm=scene.getObjectByName('touch')
const tip=new T.Vector3(),normal=new T.Vector3()
for(const route of ['normal','dificil','reserva']){
 const states=run(route)
 const limits={hand:0,bank:0,board:0,head:0,contact:0}
 let previous
 for(const state of states){
   const {t,d,x}=state,frame=boardMotion(state)
   assert.ok(Math.abs(frame.deck-rideHeight(state)-state.air)<.035)
   const lip=lipPoint(shape(t),d,t)
   assert.ok(lip.every(Number.isFinite))
   const head=pose(state,false,0),hand=palm.position.clone()
   const orientation=deck.quaternion.clone(),point=deck.position.clone()
   assert.ok(hand.distanceTo(head)<1.65)
   assert.ok(Math.abs(point.x-x)<1e-7)
   const other=pose(state,true,0)
   assert.ok(head.distanceTo(other)<1e-8)
   assert.ok(point.distanceTo(deck.position)<1e-8)
   assert.ok(orientation.angleTo(deck.quaternion)<1e-6)
   if(previous){
     limits.hand=Math.max(limits.hand,hand.distanceTo(previous.hand),palm.position.distanceTo(previous.pov))
     limits.head=Math.max(limits.head,head.distanceTo(previous.head))
     limits.bank=Math.max(limits.bank,orientation.angleTo(previous.orientation))
     limits.board=Math.max(limits.board,point.distanceTo(previous.point))
   }
   if(state.touch){
     const hit=contact(state)
     tip.set(0,0,-.145).applyQuaternion(palm.quaternion).add(palm.position)
     normal.set(hit.x,hit.y,hit.z)
     limits.contact=Math.max(limits.contact,tip.distanceTo(normal))
     assert.ok(palm.position.distanceTo(hand)<1e-8)
   }
   previous={hand,pov:palm.position.clone(),head,point,orientation}
 }
 console.log(route,Object.fromEntries(Object.entries(limits).map(([k,v])=>[k,+v.toFixed(4)])))
 assert.ok(limits.hand<.155,'La mano salta entre cuadros')
 assert.ok(limits.bank<.18,'Cambio angular brusco de la tabla')
 assert.ok(limits.head<.14&&limits.board<.12,'Salto de posición')
 assert.ok(limits.contact<.016,'El punto de roce no coincide con la guía de los dedos')
}
