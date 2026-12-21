import assert from 'node:assert/strict'
import {Boxing} from '../src/vision/boxing.mjs'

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
   time+=1000/fps
   b.ingest({pose,world,time},1)
   return b.input(time)
 }
 function run(n,task={}){let mask=0;for(let i=0;i<Math.ceil(n*fps);i++)mask=sample(task);return mask}
 assert.equal(run(.8),0)
 assert.equal(run(.32,{hold:true}),128)
 assert.equal(run(.3,{lean:.49}),32)
 assert.equal(run(.31,{lean:-.55}),16)
 assert.equal(run(.34,{dip:.48}),64)
 assert.equal(run(.3,{missing:true}),0)
 for(const [opts,mask,style] of [
   [{reach:1},1,'Recto'],[{reach:1,side:1},2,'Recto'],[{reach:1,y:-.4},4,'Recto'],[{reach:1,y:-.4,side:1},8,'Recto'],
   [{reach:.32,x:-.34},1,'Gancho'],[{reach:.34,y:.47},1,'Uppercut']
 ]){
   run(.4,{y:style==='Uppercut'?-.42:.22})
   const samples=[]
   for(let i=0;i<Math.ceil(fps*.16);i++)samples.push(sample(opts))
   assert.ok(samples.includes(mask),[fps,style,mask,samples].join('/'))
   assert.equal(b.technique,style)
   assert.equal(run(.35,opts),0)
 }
 run(.3)
 assert.equal(sample({high:true}),256)
 assert.equal(run(.47,{high:true}),0)
 assert.equal(b.input(time+360),0)
 time+=560
 assert.equal(sample({reach:1}),0)
 assert.equal(run(.5,{reach:1}),0)
 console.log(fps,'Hz · golpes, esquivas, guardia, especial y pérdida de señal OK')
}
