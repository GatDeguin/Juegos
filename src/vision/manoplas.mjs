// Focus mitts use the same metres, +Z towards the back wall, and 60 Hz
// clock as Ring. The order of the capsules never changes during a catch.
import {leatherLoad} from './bag-mechanics.mjs'

const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
const mix=(a,b,t)=>a.map((v,i)=>v+t*(b[i]-v))
const add=(a,b,t=1)=>a.map((v,i)=>v+t*b[i])
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const unit=a=>{const d=Math.hypot(...a)||1;return a.map(x=>x/d)}
const zero=()=>[0,0,0]
const radius=.087,half=.026

// The coach meets a cross in front of his chin, rolls a hook inwards
// and tips the leather down for a rising blow.
function target(side,goal){
  if(!goal||goal.side!==side)return [side*.246,1.493+.041*side,.858,0,.04,-1]
  const {high,technique:k}=goal
  const hook=k===512,upper=k===1024,over=k===4096,shovel=k===8192
  // Aim the centre, compensating the tilted face. An uppercut meets
  // the lower edge first. Do not expand the hit capsule to catch it.
  const width=hook?(high?.087:.104):shovel?.097:over?.109:.073
  const height=high?(upper?1.668:over?1.625:1.657):(upper?1.31:shovel?1.302:hook?1.241:1.30)
  const yaw=hook?.236:shovel?.21:over?.17:.06
  const pitch=upper?-.5:shovel?-.37:over?.31:high?0:.075
  // Bring the low catch forward. A short hook already crosses the centre
  // line at the depth of a straight shot.
  const depth=hook&&!high?.636:upper||shovel?.67:.682
  return [side*width,height,depth,side*yaw,pitch,-1]
}

function hand(side){
  const base=target(side,null)
  return {side,base,from:base,goal:base,ready:0,blend:0,start:0,duration:1,
    recoil:zero(),speed:zero(),roll:0,spin:0,hit:null}
}

function update(h,frame,goal,initial){
  const active=goal?.side===h.side,aim=target(h.side,goal)
  if(aim.some((v,i)=>v!==h.goal[i])){
    h.start=frame
    h.duration=initial?0:Math.abs(h.base[1]-aim[1])>.3?15:12
    h.from=h.base;h.goal=aim;h.blend=h.ready
  }
  const u=h.duration?clamp((frame-h.start)/h.duration):1
  const t=u*u*(3-2*u)
  h.ready=h.blend+((active?1:0)-h.blend)*t
  h.base=mix(h.from,h.goal,t)
  // Two independent, damped catches. A glancing strike twists the strap
  // without dragging the other mitt across the next target.
  for(let j=0;j<4;j++){
    for(let i=0;i<3;i++){
      h.speed[i]-=(335*h.recoil[i]+26*h.speed[i])/240
      h.recoil[i]+=h.speed[i]/240
    }
    h.spin-=(460*h.roll+27*h.spin)/240
    h.roll+=h.spin/240
  }
  const idle=1-h.ready,beat=frame*.063+h.side
  h.center=add(h.base.slice(0,3),h.recoil)
  h.center[0]+=.012*idle*Math.sin(beat*.79)
  h.center[1]+=.014*idle*Math.sin(beat)
  h.center[2]+=.014*idle*Math.sin(beat*.51)
  h.normal=unit([h.base[3]+h.roll,h.base[4]+h.recoil[1]*2.7,h.base[5]])
  h.face=add(h.center,h.normal,radius)
  h.up=unit(add([0,1,0],h.normal,-h.normal[1]))
  h.compression=h.hit?h.hit.compression*leatherLoad(frame-h.hit.frame):0
  h.repeated=false
  h.zone=h.center[1]>1.46?'head':'body'
  h.active=active
}

export class Mitts {
  constructor(){
    this.hands=[hand(-1),hand(1)]
    this.catches=[null,null]
    this.step(0,null)
  }
  step(frame,goal){
    const initial=!this.started&&!!goal
    if(goal)this.started=true
    this.frame=frame
    for(const h of this.hands)update(h,frame,goal,initial)
    const pads=this.hands.map(h=>[add(h.center,h.up,-half),add(h.center,h.up,half),radius,h.zone])
    // Return a new snapshot. Ring sweeps the previous AND the current axis.
    const center=(this.hands.find(h=>h.active)||this.hands[0]).center
    this.volume={bag:true,center,bottom:add(center,[0,-.2,0]),top:add(center,[0,.2,0]),pads}
  }
  shape(){return this.volume}
  nearest(point){
    const [a,b]=this.hands
    return Math.hypot(...add(point,a.face,-1))<Math.hypot(...add(point,b.face,-1))?a:b
  }
  press(hit,frame=this.frame){
    const h=this.nearest(hit.point),speed=hit.speed??hit.power*3.5
    const dir=hit.direction||h.normal.map(x=>-x)
    const closing=Math.max(0,-speed*dot(dir,h.normal)+dot(h.speed,h.normal))
    const impulse=Math.min(15.5,closing*(2.72+1.1*(hit.transfer||0)))
    const strength=clamp(.68*impulse/14+.32*hit.power/1.55,.08)
    const lever=add(hit.point,h.face,-1)
    const drive=unit(mix(dir,h.normal.map(x=>-x),.42))
    const v=add(h.speed,drive,.53+3.8*strength)
    h.speed=v.map(x=>x*clamp(5/Math.max(.01,Math.hypot(...v))))
    h.spin=clamp(h.spin+strength*(lever[0]*114+dir[0]*3),-11,11)
    const impact={frame,point:hit.point.slice(),side:hit.side,zone:hit.zone,
      power:1.55*strength,impulse,compression:.024*strength,
      mitt:h.side,offset:lever,origin:h.center.slice()}
    this.catches[hit.side<0?0:1]=h.hit=this.last=impact
    h.compression=impact.compression*leatherLoad(this.frame-frame)
    return impact
  }
  squeeze(side){
    // A crossed shot may land on the opposite pad. Compress the glove
    // that actually struck it, independent of which pad is shown next.
    const hit=this.catches[side<0?0:1]
    return hit?hit.power/1.55*leatherLoad(this.frame-hit.frame):0
  }
  support(arm,glove,touch,age){
    const impact=touch?.bagContact
    const h=impact?.mitt?this.hands[impact.mitt<0?0:1]:this.nearest(touch?.point||arm.fist)
    // A 30 Hz camera can supply the same contact twice to the 60 Hz rig.
    // Only mark duplicates during initial recoil, never a lost stream.
    if(age===0)h.onset=arm.fist.slice()
    if(impact&&impact===h.hit&&age>0&&age<=3)h.repeated=h.onset?.every((v,i)=>v===arm.fist[i])
    if(age<6&&touch?.center){
      // With a sparse hook, the sample after the sweep can already show
      // the wrist on the far rim. Catch the knuckles where they crossed.
      // Allow 14 mm of slip, then release as soon as the hand withdraws.
      // Work on a copy; Ring retains the sensor data for its next sweep.
      const anchor=impact?add(touch.center,add(h.center,impact.origin,-1)):touch.center
      const offset=add(arm.fist,anchor,-1),withdraw=dot(offset,h.normal)
      const slide=add(offset,h.normal,-withdraw)
      const u=age/6
      const grip=(1-u*u*(3-2*u))*clamp(1-.014/Math.max(.014,Math.hypot(...slide)))*clamp(1-withdraw/.032)
      if(grip)arm={...arm,fist:add(arm.fist,slide,-grip),elbow:add(arm.elbow,slide,-.36*grip)}
    }
    const delta=add(arm.fist,h.center,-1)
    const radial=add(delta,h.up,-clamp(dot(delta,h.up),-half,half))
    const axial=dot(radial,h.normal)
    const distance=Math.hypot(...radial)
    if(axial>radius+glove||distance>radius+glove||axial<-.13)return arm
    // Hold the front hemisphere for a sparse camera sample that crosses
    // the pad centre. Keep tangential movement and release on withdrawal.
    const contact=touch&&age<=10
    const n=contact&&dot(touch.normal,h.normal)>.45?unit(mix(touch.normal,h.normal,.6)):
      axial>.04?unit(radial):h.normal
    const give=contact?Math.max(h.compression,age===0?.014*clamp((touch.power||0)/1.55):0):.003
    const depth=Math.max(0,radius+glove-dot(radial,n)-give)
    if(!depth)return arm
    return {...arm,fist:add(arm.fist,n,depth),elbow:add(arm.elbow,n,.36*depth)}
  }
}
