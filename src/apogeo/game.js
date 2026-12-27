import {Backpack} from './dynamics.js'
export const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n))
export const mix=(a,b,x)=>a+(b-a)*x
export const smooth=t=>t*t*(3-2*t)
export const initialAir=1, airScale=60
export const airPercent=air=>Math.ceil(100*clamp(air))
export const sites=[
 {name:'Energía solar',zone:'S3',view:'Día',pos:[-25.1,5.6,9.25],yaw:1.26,anchor:[-24,5.6,6.6],seconds:95},
 {name:'Refrigeración',zone:'Columbus',view:'Noche',pos:[-13.15,2.75,19.1],yaw:2.25,anchor:[-10.1,1.4,17.5],seconds:110},
 {name:'Comunicaciones',zone:'Kibō',view:'Aurora',pos:[15.1,2.0,21.6],yaw:-2.26,anchor:[15,-1.3,19.2],seconds:125},
 {name:'Sellado del casco',zone:'P3',view:'Amanecer',pos:[24.4,10.94,10.6],yaw:1.13,anchor:[23.9,5.1,6.9],seconds:135}
]
export const sequence=[0,2,1]
export const fuse=i=>[(i-1)*.343,-.022]
export const rail=i=>[i?-.138:.138,i?-.116:.112]
export const slot=i=>[-.375,.179-i*.179]
export const plug=i=>[.375,.179-[1,2,0][i]*.179]
export const crack=[[-.466,.118],[-.353,.068],[-.31,-.03],[-.206,-.011],[-.119,-.127],[-.043,-.071],[.058,-.108],[.14,.023],[.227,.002],[.303,.123],[.41,.086]]
export const sampleSeam=t=>{
 const p=clamp(t)*(crack.length-1),i=Math.min(Math.floor(p),crack.length-2)
 return crack[i].map((v,k)=>mix(v,crack[i+1][k],p-i))
}
export const check=[.445,-.178]
export const steps=[3,2,3,2]
const distance=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1])
export class EVA{
 constructor(index=0,difficulty='normal'){
  this.index=index
  this.difficulty=difficulty
  this.precision=difficulty==='expert'?1.34:difficulty==='guided'?.74:1
  this.reserve=sites[index].seconds*(difficulty==='expert'?.48:difficulty==='guided'?1.65:1)
  this.accumulator=0
  this.misses=0
  this.idle=0
  this.attempt=false
  this.drive=0
  this.cableEnd=null
  this.phase='flight'
  this.step=0
  this.fraction=0
  this.elapsed=0
  this.travel=0
  this.speed=0
  this.pack=new Backpack(index)
  this.working=false
  this.grab=false
  this.release=false
  this.jobs=[0,0,0]
 }
 get site(){return sites[this.index]}
 get air(){return clamp(initialAir*(1-this.elapsed/this.reserve))}
 get score(){return Math.max(0,Math.round((600+400*this.air-this.misses*35)*this.precision))}
 get advice(){
  if(this.phase==='flight')return 'Soltá para seguir por inercia. Los retropropulsores frenan al llegar.'
  return ['Sostené hasta que trabe. Soltá entre palancas.','Mantené el centro naranja entre las marcas verdes.','Seguí el número del cable hasta el lado derecho.',this.step?'Sostené TEST hasta confirmar la presión.':'Si perdés el arco, retomá desde la marca.'][this.index]
 }
 get instructions(){
  if(this.phase==='flight')return [this.pack.docking?'Frenando en '+this.site.zone:'Avanzá hasta '+this.site.zone,this.pack.docking?'Retropropulsores activos':this.grab?'Mantené % para impulsar':this.speed>0?'En deriva · Volvé a apuntar para impulsar':'Apuntá al aro y mantené %']
  if(this.phase==='done')return ['Sistema en línea','Preparando traslado']
  if(this.release&&this.step>0)return ['Paso completado','Soltá para continuar']
  const i=this.step
  switch(this.index){
   case 0:return ['Rearmá el interruptor '+['A','C','B'][i],'Mantené % sobre la palanca']
   case 1:return ['Regulá la válvula '+(i?'B':'A'),this.grab?'Llevá el mando a la zona verde y sostené':'Arrastrá el mando con %']
   case 2:return ['Conectá el cable '+['①','②','③'][i],this.grab?'Llevalo a la toma marcada y sostené':'Sujetá el conector con %']
   default:return i?['Verificá la presión','Mantené % sobre TEST']:['Sellá la fisura',this.grab?'Seguí el aro sin soltar':'Mantené % en el inicio de la fisura']
  }
 }
 get target(){
  if(this.phase==='flight')return [0,.02]
  if(this.phase!=='work')return [0,0]
  switch(this.index){
   case 0:{const [x,y]=fuse(sequence[this.step]);return [x,y-.073]}
   case 1:return this.grab?rail(this.step):this.handle(this.step)
   case 2:return this.grab?plug(this.step):slot(this.step)
   default:return this.step?check:sampleSeam(this.jobs[0])
  }
 }
 handle(i){return [mix(i?.39:-.39,rail(i)[0],this.jobs[i]/.795),rail(i)[1]]}
 get progress(){
  if(this.phase==='flight')return this.travel
  return this.fraction
 }
 clear(){this.grab=false;this.working=false;this.fraction=0;this.idle=0;this.attempt=false;this.drive=0;this.cableEnd=null}
 advance(){
  this.jobs[this.step]=1
  this.step++
  this.clear()
  this.release=true
  if(this.step===steps[this.index]){
    this.phase='done'
    return 'complete'
  }
  return 'step'
 }
 // All work coordinates are metres on the tangent plane of the service bay.
 tick(dt,down,near,p){
  if(this.phase==='done'||this.phase==='failed')return
  if(dt>=this.reserve-this.elapsed){this.phase='failed';this.elapsed=this.reserve;this.clear();return 'fail'}
  const h=1/120
  this.accumulator+=dt
  while(this.accumulator>=h-1e-9){
   this.accumulator-=h
   const event=this.integrate(h,down,near,p)
   if(event){this.accumulator=0;return event}
  }
 }
 integrate(dt,down,near,p){
  if(this.phase==='done'||this.phase==='failed')return
  this.elapsed+=dt
  if(this.air<=0){this.phase='failed';this.clear();return 'fail'}
  if(!down){
   if(this.attempt&&this.phase==='work'&&!this.release)this.misses++
   this.attempt=false;this.release=false;this.grab=false
  }else if(!this.release)this.attempt=true
  this.idle=this.working?0:this.idle+dt
  this.working=false
  const flying=this.phase==='flight'
  if(flying&&down&&near)this.grab=true
  this.pack.step(dt,flying&&this.grab,!flying)
  if(flying){
   this.speed=this.pack.speed
   this.travel=this.pack.distance
   this.working=this.grab
   if(this.travel>=1){
    this.phase='work';this.release=down;this.clear()
    return 'arrive'
   }
   return
  }
  if(this.release)return
  const i=this.step,j=this.index
  if(down && near && !this.grab){
   this.grab=true
   this.offset=j===1?clamp(p[0]-this.handle(i)[0],-.043,.043):0
  }
  if(j===0||j===3&&i){
   this.working=down&&near
   this.fraction=clamp(this.fraction+(this.working?dt/(j?2.1:1.2):-dt*.8))
   this.jobs[i]=this.fraction
  }else if(j===1){
   if(this.grab){
    const start=i?.39:-.39
    const intended=(p[0]-this.offset-start)/(rail(i)[0]-start)*.795
    const displacement=clamp(intended,0,1.2)-this.jobs[i]
    this.drive+=(displacement*1024-this.drive*59)*dt
    this.jobs[i]=clamp(this.jobs[i]+this.drive*dt,0,1.2)
    this.working=Math.abs(this.jobs[i]-.795)<.095/this.precision
   }else{
    this.drive=0
   }
   this.fraction=clamp(this.fraction+(this.working?dt/.68:-dt*2))
  }else if(j===2){
   this.working=this.grab
   if(this.grab){
    this.cableEnd??=slot(i)
    const snap=near?plug(i):p
    const a=1-Math.exp(-dt*31)
    this.cableEnd[0]=mix(this.cableEnd[0],clamp(snap[0],-.48,.48),a)
    this.cableEnd[1]=mix(this.cableEnd[1],clamp(snap[1],-.26,.26),a)
   }else this.cableEnd=null
   this.fraction=this.grab&&near?clamp(this.fraction+dt/.36):0
  }else{
   if(this.grab){
    const front=sampleSeam(this.jobs[0])
    this.working=distance(p,front)<.12/this.precision&&p[0]>front[0]-.047/this.precision
    if(this.working)this.jobs[0]=clamp(this.jobs[0]+dt*.24)
   }
   this.fraction=this.jobs[0]
  }
  if(this.fraction>=1)return this.advance()
 }
}
