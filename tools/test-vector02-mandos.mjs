import assert from 'node:assert/strict'
import {Mission} from '../src/vector02/mission.js'
import {checkpoint} from '../src/vector02/case.js'
import {controls} from '../src/vector02/instruments.js'
import {Group} from 'three'

globalThis.document={createElement:()=>({getContext:()=>({fillText(){},fillRect(){}})})}
const off={x:.04,y:.17}
let cases=0,steps=0
for(const hz of [30,60,120])for(const reduced of [false,true]){
 const dt=1/hz
 const tick=(g,aim=off,input={})=>g.update(dt,{swap:-1,aim,...input})
 const begin=i=>{
   const g=new Mission(checkpoint(i),{reduced},'campaign',{waves:[],people:0})
   for(let f=0;f<5*hz&&(g.phase!=='task'||g.actionTime<.5);f++)tick(g)
   assert.equal(g.phase,'task')
   return g
 }
 for(const i of [5,7,9,10,14,20,29]){
   const g=begin(i),scene=new Group(),kit=controls(scene,g,reduced?0:2)
   const {job}=g.sector
   const pose=()=>{
     kit.update(g,dt);kit.root.updateMatrixWorld(true)
     kit.root.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)))
   }
   const labels=g.task[1]
   for(let k=0;k<labels.length;k++){
     for(let f=0;f<.25*hz;f++)tick(g,g.targets()[k],{cam:true})
     assert.ok(g.hold>.2)
     pose()
     tick(g,g.targets()[k],{cam:true,lost:true})
     assert.equal(g.hold,0)
     assert.equal(g.signed,k)
     assert.equal(g.pull,null)
     tick(g)
     if(job==='locks'){
       for(let f=0;f<.3*hz;f++)tick(g,g.targets()[k],{cam:true})
       const t=g.actionTime
       for(let f=0;f<.24*hz&&g.signed===k;f++){
         const {x,y}=g.targets()[k]
         tick(g,{x,y:y+.066*(f+1)/Math.ceil(.22*hz)},{cam:true})
         if(f%3===0)pose()
       }
       assert.ok(g.actionTime-t<.3&&g.lastAction?.stroke===1)
     }else if(g.tracking){
       const t=g.actionTime
       for(let f=0;f<hz&&g.signed===k;f++)tick(g,g.targets()[k],{cam:true,fire:true})
       assert.ok(g.actionTime-t<.77)
     }else tick(g,g.targets()[k],{fire:true})
     assert.equal(g.signed,k+1)
     const action=g.events.filter(e=>e.name==='gate').at(-1)
     assert.deepEqual([action.job,action.action,action.done],[job,k,k===labels.length-1])
     pose();steps++
     if(g.phase==='task')tick(g)
   }
   assert.equal(g.phase,'clear')
   for(let n=0;n<hz;n++)tick(g)
   pose()
   assert.ok(!kit.root.visible)
   kit.dispose()
   assert.equal(scene.children.length,0)
   cases++
 }
 const g=begin(9)
 for(let i=0;i<hz*2;i++)tick(g,g.targets()[0],{cam:true,covered:true})
 assert.equal(g.signed,0)
}
console.log('Mandos 3D, arrastre, seguimiento, pérdida de señal y cierre',{cases,steps})
