import {floor,section,smooth,mix} from './surf.mjs'
import {swell} from './swell.mjs'
export {swell}

// Interpolate in distance travelled, so foam remains on the water during a jump.
export function wakeAt(s,z){
  const d=s.d-z
  let a=[s.d,s.x,s.lean,Math.max(0,1-s.air*5),s.splash]
  for(const b of s.wake){
    if(b[0]<=d){
      const f=(a[0]-d)/Math.max(.0001,a[0]-b[0])
      return [mix(a[1],b[1],f),mix(a[2],b[2],f),mix(a[3],b[3],f),mix(a[4],b[4],f)]
    }
    a=b
  }
  return a.slice(1)
}

// Recover the water a fingertip crossed, in world distance. A released
// hand can no longer drag old foam up or down with it.
export function fingerTrail(s,hand,z){
  if(z<hand.z-.04||z>2.86)return null
  let x=hand.x,y=hand.y,on=+s.touch,age=0,along=hand.z
  for(const source of s.rails){
    const dt=s.t-source.t
    const point=source.brush
    const next=s.d-source.d+(point?.z??hand.z)-.68*dt
    if(next>=z){
      const f=Math.max(0,(z-along)/Math.max(.0001,next-along))
      const a=mix(age,dt,f)
      const strength=mix(on,+!!point,f)*(1-smooth(.042,.29,a))
      if(strength<=0)return null
      return {x:mix(x,point?.x??x,f),y:mix(y,point?.y??y,f)+a*(.93-1.2*a),strength}
    }
    along=next;age=dt;on=+!!point
    if(point){x=point.x;y=point.y}
  }
  return null
}

// All samplers work in metres along the same path. The long waves lift the board,
// the shorter ones break up the reflection without shaking the camera.
export function rideHeight(s,z=0){
  return floor(s.x)+swell(s.x,s.d-z,s.t)
}
// The first reef breaks steeply, the second spreads out, the third throws
// farther. Interpolate along the reef, not between render frames. The line
// where the hand and board ride (u <= 1.28) belongs to the physical face.
export function reef(t,z,d,w){
  const down=t+.046*z
  const wide=smooth(14,19,down)*(1-smooth(25,30,down))
  const late=smooth(27.5,32.5,down)
  const shoal=.53*Math.sin(.39*d-.76*t)+.29*Math.sin(.82*d-.93*t)+.18*Math.cos(1.73*d-1.51*t)
  // A long pressure front advances down the reef. The leading edge of the
  // pocket has room to move independently of the player's contact patch.
  // Delays are carried with the water rather than redrawn each frame.
  const group=.76*Math.sin(.29*d-.97*t)+.48*Math.sin(.47*d-.66*t+.31*z)
  const bore=.57*Math.cos(.66*d-1.29*t)+.43*Math.sin(1.18*d-2.14*t+group)
  const onset=smooth(-.71,-3.67,z)
  const push=onset*(.71*wide-.52*late+.31*group+.14*bore)
  const pocket=w.curl
  w.curl=pocket+pocket*(1-pocket)*push*.64
  w.cross=Math.sin(Math.PI*w.curl)
  const pitch=w.curl*(1-w.kick)
  const surgeFront=smooth(-.78,-5.8,z)*(1-smooth(-6,-15,z))
  const feather=surgeFront*(1-w.kick)*(1-w.curl)
  // Local sections start to crumble before or after their neighbours.
  const spill=.84*feather*smooth(-.7,.96,group+.45*bore)
  const plungeDepth=.21*group+.11*bore+.27*late-.17*wide
  const ledge=pitch*(.097+.056*bore+.053*group-.046*wide)
  const ribs=pitch*(.025*Math.sin(2.54*d-3.39*t)+.013*Math.cos(4.13*d-4.91*t+.74*bore))
  const lean=feather*(.21*group+.14*bore)
  w.rise+=feather*(.087*group+.055*bore-.099*spill)
  // As the tube vents, the intermediate section leans into the opening
  // before the last fold falls. Both corrections die on the rider's plane.
  const tongue=onset*w.curl*(1-w.curl)*(1-w.kick)
  const pull=pitch*(-.11+.45*wide+.21*late+.17*shoal)+tongue*(.76+.29*bore)
  const arch=pitch*(.045-.127*wide+.195*late+.132*shoal)
  const fan=pitch*(.13-.24*wide+.27*late+.15*Math.sin(.55*d-.69*t))+tongue*(.65+.28*group)
  // Stop building repeated knees on the horizon beyond the active break.
  const away=smooth(-6,-26,z)
  w.rise+=(1+.046*Math.sin(.41*t+.17*z)-w.rise)*away
  w.kick*=1-away
  w.base+=(1.23-w.base)*away
  // The reef bends down the line. A finite shoulder first releases the
  // pitch, then runs out into a low swell. All terms vanish at the rider.
  const shoulder=14.3+1.68*Math.sin(t*.64)+1.17*Math.cos(t*1.124)+1.38*wide
  const open=smooth(-1.65,-shoulder,z)
  const shoaling=smooth(-3.82,-shoulder-.61,z)
  const distant=smooth(-shoulder,-26,z)
  const height=(1-shoaling*.71)*(1-distant*.93)
  const bend=open*(-.24+.18*Math.cos(.41*t+.26*z)+.04*wide)+1.12*distant
  const surge=.31*Math.sin(.67*d-1.12*t)+.39*Math.sin(.25*d-.97*t)
  const crestShift=(1-w.curl)*(.56*open+.61*shoaling)
  const sweep=smooth(-3.3,-17,z)*(-1.53+.39*Math.sin(t*.41))*(1-.46*distant)
  w.reef={spill,ledge,ribs,plungeDepth,lean,pull,arch,fan,shoal,away,open,distant,bend,height,surge,crestShift,sweep}
  return w
}

// Apply the same spatial transform to the visible ribbon, the free edge
// and every emitter. The lower boundary remains continuous with the trough.
function runout(w,p,u){
  const reef=w.reef
  if(!reef)return p
  const {bend,open,height,distant,crestShift,surge}=reef
  const level=u*.5
  const taper=smooth(0,1.7,u)
  const flatten=smooth(1.,1.96,u)*Math.min(1,crestShift)
  const unroll=1.1+u*(.51+.055*open)
  p[0]=mix(p[0],unroll,flatten)+reef.sweep+bend*(.28*level+.72*taper)
  p[1]*=height
  const offshore=level*level*open*(1-distant)
  p[1]+=(.16+.29*surge)*offshore
  return p
}

// Water rolls forward in packets. The front of each packet pitches first,
// then thins and falls. The mesh and the spray share the launch profile.
export function crest(w,d,t,detail=1){
  const [x,y]=section(w,2)
  const c=w.curl
  const drift=d-1.24*t
  const phase=1.13*drift+.81*Math.sin(.47*d-.61*t)+.37*Math.sin(2.13*drift+.5*t)
  const peak=Math.sin(phase),front=Math.cos(phase)
  const pulse=smooth(-.62,1,peak+.22*Math.sin(2.58*d-3.5*t))
  const wind=.5+.5*Math.sin(.71*d-1.31*t+.68*front)
  // As the shoulder flattens, part of the comb keeps peeling past the lip.
  const active=(1-w.kick)**2+w.kick*(.22+.25*pulse)
  const exposure=1-.89*(w.reef?.open||0)
  const energy=active*(.24+.45*pulse+.16*wind+.38*(w.reef?.spill||0))*exposure*(1-(w.reef?.distant||0))
  const throwTime=.09+.14*pulse+.041*front+.077*c
  const fall=4.905*throwTime*throwTime
  const ripple=detail*active*exposure
  const fingers=.064*Math.sin(5.3*d-3.6*t)+.026*Math.sin(11.7*d+1.85*t)
  const jet=.094*Math.sin(.86*drift+.44*peak)+.042*Math.sin(3.64*drift+.74*front)
  const fallLine=.59*Math.sin(1.78*d-3.18*t)+.41*Math.cos(3.42*drift)
  const peel=active*(.048+.26*(1-c))*fallLine
  const roll=active*(.073*peak+.038*front)*detail
  const spilling=w.reef?.spill||0
  const reach=-.36*spilling+active*(.18-1.42*throwTime)-ripple*jet+peel+ripple*(fingers+.018*Math.cos(16.3*d-t))-(w.reef?.pull||0)
  const ridge=w.kick*exposure*(.19+.18*pulse+.11*wind+.092*fallLine)
  const sag=ridge-.59*spilling+active*(.076+roll-fall-.52*c*(1-c))+.48*peel-.86*ripple*jet-(w.reef?.fan||0)+
    ripple*(.084*Math.sin(2.46*d-2.8*t)+.87*fingers+.023*Math.cos(17.9*d+2.1*t))
  const tip=runout(w,[x+reach,y+sag-(w.reef?.away||0)*.96],2)
  const lip={x:tip[0],y:tip[1],reach,sag,roll,energy,wind,curl:c}
  lip.strike=plunge(w,lip,d,t)
  return lip
}
// Intersect the folding sheet with the supporting swell in this slice.
// An impact can be well above the bottom vertex of a submerged sheet.
// Interpolate at the crossing to keep emission continuous between stations.
function plunge(w,lip,d,t){
  const ground=x=>floor(x)+swell(x,d,t)
  let x=lip.x,y=lip.y,u=2
  // No impact is possible above the highest Gerstner crest. Most
  // historical spray emitters can skip the inverse orbit completely.
  if(w.curl<.67||y-floor(x)>.307)return {x,y,power:0,u}
  const level=ground(x),gap=y-level
  if(gap>.23)return {x,y,power:0,u}
  if(gap<0&&w.reef){
    let lo=1.53,hi=2
    for(let j=0;j<13;j++){
      u=(lo+hi)/2
      const point=facePoint(w,lip,u)
      if(point[1]>ground(point[0]))lo=u
      else hi=u
    }
    u=(lo+hi)/2
    x=facePoint(w,lip,u)[0]
  }
  const power=smooth(.23,-.075,gap)*smooth(.67,.92,w.curl)
  return {x,y:gap<0?ground(x):mix(y,level,power),power,u}
}
// The water first steepens and lifts, then falls faster as the sheet thins.
// Both the mesher and the diagnostic sweep use this exact cross section.
export function facePoint(w,lip,u,station=-1){
  const p=section(w,u,station)
  if(u<=1.28)return runout(w,p,u)
  const {arch,fan,shoal,away,ledge,ribs,plungeDepth,lean,spill}=w.reef
  const shoulder=smooth(1.28,1.86,u)
  const drop=Math.max(0,(u-1.68)/.32)
  const edge=smooth(1.64,2,u)
  const roll=4*shoulder*(1-shoulder)
  const lift=shoulder*(1-edge)
  const steep=w.curl*(1-w.kick)
  p[0]+=lip.reach*(.74*shoulder+.26*edge)+roll*(.55*lip.roll-.19*steep)+lift*.18*shoal
  p[1]+=lip.sag*(.17*edge+.83*drop*drop)+roll*(.84*lip.roll+arch)+lift*(.13*steep+fan)
  p[1]-=away*shoulder*.96
  // Packet fronts bend toward the beach before the sheet begins to fall.
  const wall=smooth(1.28,1.58,u)*(1-smooth(1.58,1.98,u))*(1-w.kick)
  p[0]+=wall*(.18*shoal+.14*w.reef.surge)
  p[1]+=wall*(.11*shoal+.115*w.reef.surge)
  // Bow the ceiling out and draw water up the wall behind the lip. Both
  // ends are pinned, so neither the fingertips nor the emitters slide.
  const roof=smooth(1.28,1.57,u)*(1-smooth(1.57,2,u))
  const wedge=smooth(1.39,1.73,u)*(1-smooth(1.73,2,u))
  p[0]+=wall*lean+roof*(.81*ledge+ribs)-wedge*(.25*steep+.32*spill)
  p[1]+=roof*(.19*steep+ledge+.38*ribs)-wedge*(steep*plungeDepth+.14*spill)
  // Match the last leg to a sheet in free fall. Elapsed time is recovered
  // from the drop height so the horizontal velocity remains constant.
  if(u>1.59&&steep>.36){
    const v=(u-1.59)/.41
    const start=lip.takeoff??=facePoint(w,lip,1.59)
    const dy=Math.max(.0,start[1]-lip.y)
    const vy=.71+.49*plungeDepth
    const duration=(Math.sqrt(vy*vy+19.62*dy)-vy)/9.81
    const time=v*duration
    const weight=smooth(.36,1,steep)*smooth(0,.58,v)*.87
    const falling=runout(w,p,u)
    falling[0]=mix(falling[0],mix(start[0],lip.x,v)+ribs*4*v*(1-v),weight)
    falling[1]=mix(falling[1],start[1]-time*(vy+4.905*time)+v*Math.max(0,lip.y-start[1]),weight)
    return falling
  }
  return runout(w,p,u)
}
export function lipPoint(w,d,t,detail=1){
  const q=crest(w,d,t,detail)
  return [q.x,q.y]
}
export function boardMotion(s){
  const water=rideHeight(s),flying=smooth(0,1.17,s.air)
  const launch=Math.min(1,Math.max(0,(s.t-s.released)*8))
  const spin=flying*(.75+.19*Math.sin(s.up*.43))
  const yaw=-.216*s.heading+.155*s.compress+.97*spin+.033*Math.sin(s.d*.71)
  // Fit the supporting plane to the wetted footprint. Short chop does
  // not lift the entire board. Unload the probes as the fins clear.
  const sn=Math.sin(yaw),cs=Math.cos(yaw)
  const probe=(across,along)=>{
    const x=s.x+across*cs+along*sn
    return floor(x)+swell(x,s.d+sn*across-along*cs,s.t)
  }
  const fore=probe(0,-.64),aft=probe(0,.64)
  const port=probe(-.221,.075),starboard=probe(.221,.075)
  const wet=1-smooth(.001,.21,s.air)
  const pitch=.057+(fore-aft)*.61*wet+s.up*.061*flying*launch+.033*s.load
  const grade=.134*Math.max(0,s.x+1.75)*cs
  const heel=(starboard-port)/.442-grade
  const bank=s.bank*.86-.49*spin+.264*heel*wet
  const mean=(fore+aft+port+starboard)*.25
  const deck=water+.028+s.air-.024*s.load+.006*wet*Math.tanh((mean-water)*55)
  if(!s.origin)return {water,flying,spin,pitch,bank,yaw,deck}
  const release=smooth(0,.39,s.age),bob=smooth(0,.22,s.age)*Math.sin(s.age*10.4)*Math.exp(-2.63*s.age)
  return {water,flying,spin,bank,yaw:yaw-.66*release,
    pitch:pitch+.34*bob,deck:deck+.15*bob+.029*release}
}
