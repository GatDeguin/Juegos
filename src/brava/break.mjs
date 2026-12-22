import {floor,section,smooth,mix} from './surf.mjs'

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

// All samplers work in metres along the same path. The long waves lift the board,
// the shorter ones break up the reflection without shaking the camera.
export function swell(x,d,t){
  return .041*Math.sin(d*.94+x*1.48-t*1.94)
    +.023*Math.sin(d*1.71-x*2.03+t*1.2)
    +.009*Math.sin(d*3.55+x*.71-t*3.3)
}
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
  const pitch=w.curl*(1-w.kick)
  const pull=pitch*(-.11+.45*wide+.21*late+.17*shoal)
  const arch=pitch*(.045-.127*wide+.195*late+.132*shoal)
  const fan=pitch*(.13-.24*wide+.27*late+.15*Math.sin(.55*d-.69*t))
  // Stop building repeated knees on the horizon beyond the active break.
  const away=smooth(-6,-26,z)
  w.rise+=(1+.046*Math.sin(.41*t+.17*z)-w.rise)*away
  w.kick*=1-away
  w.base+=(1.23-w.base)*away
  w.reef={pull,arch,fan,shoal,away}
  return w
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
  const active=(1-w.kick)*(1-w.kick)
  const energy=active*(.29+.51*pulse+.20*wind)
  const throwTime=.09+.14*pulse+.041*front+.077*c
  const fall=4.905*throwTime*throwTime
  const ripple=detail*active
  const fingers=.057*Math.sin(5.3*d-3.6*t)+.023*Math.sin(11.7*d+1.85*t)
  const roll=active*(.073*peak+.038*front)*detail
  const reach=active*(.18-1.42*throwTime)+ripple*(fingers+.018*Math.cos(16.3*d-t))-(w.reef?.pull||0)
  const sag=active*(.076+roll-fall-.52*c*(1-c))-(w.reef?.fan||0)+
    ripple*(.084*Math.sin(2.46*d-2.8*t)+.87*fingers+.023*Math.cos(17.9*d+2.1*t))
  return {x:x+reach,y:y+sag-(w.reef?.away||0)*.96,reach,sag,roll,energy,wind,curl:c}
}
// The water first steepens and lifts, then falls faster as the sheet thins.
// Both the mesher and the diagnostic sweep use this exact cross section.
export function facePoint(w,lip,u){
  const p=section(w,u)
  if(u<=1.28)return p
  const {arch,fan,shoal,away}=w.reef
  const shoulder=smooth(1.28,1.86,u)
  const drop=Math.max(0,(u-1.68)/.32)
  const edge=smooth(1.64,2,u)
  const roll=4*shoulder*(1-shoulder)
  const lift=shoulder*(1-edge)
  const steep=w.curl*(1-w.kick)
  p[0]+=lip.reach*(.74*shoulder+.26*edge)+roll*(.55*lip.roll-.19*steep)+lift*.18*shoal
  p[1]+=lip.sag*(.17*edge+.83*drop*drop)+roll*(.84*lip.roll+arch)+lift*(.13*steep+fan)
  p[1]-=away*shoulder*.96
  return p
}
export function lipPoint(w,d,t,detail=1){
  const q=crest(w,d,t,detail)
  return [q.x,q.y]
}
export function boardMotion(s){
  const water=rideHeight(s),flying=smooth(0,1.17,s.air)
  const launch=Math.min(1,Math.max(0,(s.t-s.released)*8))
  const spin=flying*(.75+.19*Math.sin(s.up*.43))
  const chop=(rideHeight(s,-.62)-rideHeight(s,.62))*.64
  const yaw=-.216*s.heading+.155*s.compress+.97*spin+.033*Math.sin(s.d*.71)
  // Match the cross-slope sampled by the nose and tail when pointing up the face.
  const grade=.134*Math.max(0,s.x+1.75)
  const pitch=.057+(chop-grade*Math.sin(yaw))*(1-flying)+s.up*.061*flying*launch+.033*s.load
  const bank=s.bank*.86-.49*spin+.025*Math.sin(s.d*2.1)
  return {water,flying,spin,pitch,bank,yaw,deck:water+.033+s.air-.029*s.load}
}
