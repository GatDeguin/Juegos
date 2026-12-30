import {start,step,dt,clamp,clock} from './flight.mjs'
import {rankRun,winner} from './precision.mjs'
import {Pass} from './coach.mjs'
import {pilots} from './turns.mjs'
const keys=[['KeyA','KeyD','KeyW'],['ArrowLeft','ArrowRight','ArrowUp']]
export class SplitScreen {
 constructor(){
  this.lanes=pilots.slice(0,2).map(p=>({f:start('ice'),pass:new Pass(),pilot:p,control:null,final:null}))
  this.acc=0;this.running=false;this.done=false;this.started=false
 }
 input(event,stacked,width,height){
  const {clientX:x,clientY:y,pointerId:id,type}=event
  if(type==='pointerdown'){
   const slot=stacked?+(y>height/2):+(x>width/2)
   this.lanes[slot].control={id,x,y,turn:0,dive:0}
  }else{
   const lane=this.lanes.find(l=>l.control?.id===id)
   if(!lane)return
   const a=lane.control
   if(type==='pointermove'){a.turn=clamp((x-a.x)/58,-1,1);a.dive=clamp((a.y-y)/65)}
   else lane.control=null
  }
 }
 toggle(active){
  if(this.done)return
  this.running=active;this.started=true
  for(const lane of this.lanes)lane.control=null
 }
 advance(seconds,held){
  if(!this.running)return
  this.acc+=seconds
  while(this.acc>=dt&&!this.done){
   for(let i=0;i<2;i++){
    const lane=this.lanes[i],{f,pass,control}=lane
    if(f.done)continue
    const [left,right,up]=keys[i]
    step(f,control||{turn:Number(held.has(right))-Number(held.has(left)),dive:Number(held.has(up))})
    pass.add(f)
    if(f.done){pass.close();lane.final=rankRun(f,pass.best)}
   }
   this.acc-=dt
   if(this.lanes.every(q=>q.final)){
    this.done=true;this.running=false
    const champion=winner(...this.lanes.map(l=>l.final))
    this.title=champion===-1?'Empate':'Ganó '+this.lanes[champion].pilot.name
   }
  }
 }
 label(i){
  const a=this.lanes[i],b=a.final
  return b?b.score+' pts · '+clock(b.time):a.f.reset?'Impacto · +2 s':Math.floor(Math.max(a.pass.length,a.pass.best))+' m · '+clock(a.f.t+a.f.penalty)
 }
}
