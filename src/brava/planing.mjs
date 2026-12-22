import * as T from 'three'
import {boardMotion,swell} from './break.mjs'
import {clamp,floor,smooth,dt} from './surf.mjs'

// One loft for the visible board, the soles and both rails. u runs tail to nose.
export const radius=u=>.292*Math.sin((.13+.87*clamp(u))*Math.PI)**.64
export const rocker=u=>.148*u**6+.044*(1-u)**4
export const station=z=>clamp((1-z)/2.18)
export function poseMatrix(s,out=new T.Matrix4()){
 const {pitch,yaw,bank,deck}=boardMotion(s)
 return out.makeRotationFromEuler(new T.Euler(pitch,yaw,bank,'YXZ')).setPosition(s.x,deck,0)
}

// Sample both rails in the water frame. A carving board may have only one wet
// side. Never emit a new sheet from a dry nose, even with a full turn input.
const sections=25
export function railStrip(s,row){
 const matrix=poseMatrix(s),point=new T.Vector3()
 const data=row||new Float64Array(2*sections*7)
 for(let side=0;side<2;side++)for(let j=0;j<sections;j++){
   const sign=2*side-1,z=-.86+1.8*j/(sections-1),u=station(z)
   const {x,y,z:along}=point.set(sign*radius(u),rocker(u),z).applyMatrix4(matrix)
   const gap=y-(floor(x)+swell(x,s.d-along,s.t))
   const pressure=clamp(.24+sign*s.lean*.78+.18*s.low+.91*s.splash-.99*gap)
   const wet=(1-smooth(.015,.091,gap))*(1-smooth(.025,.17,s.air))
   const i=7*(j+sections*side)
   data[i]=x;data[i+1]=y;data[i+2]=along-s.d
   data[i+3]=wet;data[i+4]=pressure;data[i+5]=s.dx;data[i+6]=s.splash
 }
 return data
}

// The cache is keyed by immutable launch states, never by render order.
export function railSpray(){
 const cache=new WeakMap(),history=[]
 let newest
 function prepare(s){
   // Age zero is the present tick. s.rails starts one tick earlier.
   history[0]=newest=railStrip(s.railAnchor||s,newest)
   let i=1
   for(const anchor of s.rails){
     let strip=cache.get(anchor)
     if(!strip){strip=railStrip(anchor);cache.set(anchor,strip)}
     history[i++]=strip
   }
   for(;i<22;i++)history[i]=history[i-1]
   return history
 }
 function sample(s,side,a,b,c,d,out){
   // Fixed launch time and station for a droplet throughout its flight.
   const life=12+Math.floor(10*b)
   const ticks=(s.tick+Math.floor(a*life))%life
   const age=(ticks+(s.subTick||0))*dt
   const row=history[ticks],j=d*(sections-1),k=Math.min(sections-2,Math.floor(j)),f=j-k
   const i=(k+sections*side)*7
   const wet=row[i+3]+(row[i+10]-row[i+3])*f
   if(wet<.003)return false
   const sign=2*side-1
   const force=row[i+4]+(row[i+11]-row[i+4])*f
   const crash=row[i+6]
   const speed=(1.18+2.72*force+1.19*crash)*(.56+b)
   const lateral=sign*speed+row[i+5]*.54
   const up=(1.19+2.59*force+1.6*crash)*(.31+.69*c)
   out.x=row[i]+(row[i+7]-row[i])*f+lateral*age
   out.y=row[i+1]+(row[i+8]-row[i+1])*f+.022+age*(up-4.905*age)
   out.z=row[i+2]+(row[i+9]-row[i+2])*f+s.d-age*(1.2+.9*b)
   const t=age/(life*dt)
   out.strength=wet*(.67+.85*force)*smooth(0,.075,t)*(1-smooth(.11,.99,t))
   return true
 }
 return {prepare,sample}
}
