import {rough,clamp,approach,river,froth,falls,width,smooth,lipLength} from './channel.mjs'

// Heading in the (cross-stream, downstream) frame, wavelength, amplitude,
// steepness and current. Use one spectrum for the GPU mesh and hull probes.
const spectrum=[
 [.24,7.8,.145,.83,4.1],[-.59,4.4,.107,.81,3.7],
 [.91,2.68,.064,.68,2.2],[-.26,1.76,.042,.6,1.8]
].map(([a,length,h,q,flow])=>{
 const k=2*Math.PI/length
 return [Math.sin(a),Math.cos(a),k,h,q,Math.sqrt(9.81*k)+k*flow]
})
export const waves=`
vec2 gradientWave;
void wave(inout vec3 offset,inout vec3 jac,vec2 p,float t,float amount,vec2 d,float k,float h,float q,float omega){
 float phase=k*dot(d,p)-omega*t;
 float y=amount*h*sin(phase);
 float c=amount*h*cos(phase);
 gradientWave+=k*c*d;
 offset+=vec3(d.x,0.,-d.y)*q*c+vec3(0.,y,0.);
 jac-=q*k*y*vec3(d.x*d.x,d.x*d.y,d.y*d.y);
}
vec3 swell(vec2 p,float t,float amount,out float determinantXZ){
 gradientWave=vec2(0.);
 vec3 offset=vec3(0.),jac=vec3(1.,0.,1.);
 ${spectrum.map(([x,y,k,h,q,w])=>'wave(offset,jac,p,t,amount,vec2('+x+','+y+'),'+[k,h,q,w].join(',')+');').join('\n ')}
 determinantXZ=jac.x*jac.z-jac.y*jac.y;
 return offset;
}`

export function surfaceLevel(x,s,t){
 const amount=rough(s),gain=.16+1.04*amount
 let sum=0
 for(const [u,v,k,h,,w] of spectrum)sum+=h*Math.sin(k*(x*u+s*v)-w*t)
 const standing=Math.sin(s*1.27+Math.sin(x*1.3+s*.35)*1.18+Math.sin(s*2.37+x*.83)*.38+t*1.33)
 const ridge=Math.sin(s*.72+x*.52+Math.sin(x*1.84-s*.42)+t*1.62)
 const h=.186*standing+.087*ridge+.047*Math.sin((s-t*3.5)*4.7+Math.sin(x*3.5)*2)
 return gain*sum+amount*(h+.32*h*h)
}

// The two tubes and the keel sample the same large waves as the GPU.
// All state lives on the fixed-step simulation so replay retains the impulse.
export function buoyancy(f,dt,reset=false){
 const {u,s,t}=f
 const a=surfaceLevel(u-.72,s+1.02,t),b=surfaceLevel(u+.72,s+1.02,t)
 const c=surfaceLevel(u-.72,s-.83,t),d=surfaceLevel(u+.72,s-.83,t)
 const mid=surfaceLevel(u,s,t)
 const h=(a+b+c+d+mid*2)/6+.13*froth(s)
 const pitch=clamp((a+b-c-d)/3.7,-.24,.24)
 const roll=clamp((b+d-a-c)/2.88,-.22,.22)
 if(reset){
  f.heave=h;f.pitch=pitch;f.roll=roll
  f.up=f.spin=f.bankRate=0;f.bowL=a;f.bowR=b
  return
 }
 const left=clamp((a-f.bowL)/dt,-9,9)
 const right=clamp((b-f.bowR)/dt,-9,9)
 f.bowL=a;f.bowR=b
 const penetration=h-f.heave
 // The water can lift the hull but cannot pull it down off a crest.
 const supported=smooth(-.15,.03,penetration)
 const accel=clamp((penetration*206-11*f.up)*supported-9.81*(1-supported),-9.81,68)
 f.up=Math.min(2.52,f.up+accel*dt)
 f.heave+=f.up*dt
 f.spin+=((pitch-f.pitch)*143-12.2*f.spin)*dt
 f.pitch+=f.spin*dt
 f.bankRate+=((roll-f.roll-.037*f.turn)*128-12.6*f.bankRate)*dt
 f.roll+=f.bankRate*dt
 const v=clamp(f.speed/7.5)
 const strike=(level,rate,side)=>clamp((.12*rough(s)+.082*(rate-f.up)+.67*(level-f.heave)+.075*side*f.vel)*v)
 f.leftWash=approach(f.leftWash,strike(a,left,1),21,dt)
 f.rightWash=approach(f.rightWash,strike(b,right,-1),21,dt)
 f.pressure=approach(f.pressure,clamp(accel/40+.18*(f.leftWash+f.rightWash)),16,dt)
 const slap=Math.max(f.leftWash,f.rightWash)
 if(slap>.57&&f.t-f.sprayAt>.68)burst(f,Math.min(.5,slap*.53),f.leftWash>f.rightWash?-1:1)
}

export function burst(f,energy,side){
 if(f.t-f.sprayAt<.28&&energy<f.sprayForce)return
 f.sprayAt=f.t;f.sprayForce=energy;f.spraySide=side
 f.sprayX=f.u;f.sprayS=f.s
 f.wet=clamp(f.wet+.52*energy)
 f.film=Math.max(f.film,energy)
}

export function launch(f,lip,height){
 const slope=(river(lip)-river(lip-2))*.5
 const vy=clamp(f.up*.48+f.speed*(slope+.035+f.pitch*.21),-2.95,1.15)
 f.air={lip,height,start:river(lip)+f.heave,t:0,vy,pitch:f.pitch,roll:f.roll}
 f.stroke=f.blade=f.boost=f.power=0
 f.heave=0;f.up=0;f.landing=0
}

export function flight(f,dt){
 const a=f.air
 a.t+=dt
 const vy=a.vy-9.81*a.t
 f.y=a.start+a.t*(a.vy-4.905*a.t)
 f.airSpeed=vy
 f.pitch=a.pitch*Math.exp(-3*a.t)
 f.roll=a.roll*Math.exp(-1.45*a.t)+.068*f.turn*Math.sin(2*a.t)
 f.pressure=f.leftWash=f.rightWash=0
 const water=river(f.s)+surfaceLevel(f.u,f.s,f.t)+.13*froth(f.s)
 f.airGap=Math.max(0,f.y-water)
 if(f.s<=a.lip+lipLength||f.y>water||vy>=0)return false
 // Impact is the closing velocity along the local surface normal. Convert
 // some forward momentum to spray and store compression for the rebound.
 const slope=(river(f.s+.6)-river(f.s-.6))/1.2
 const face=(surfaceLevel(f.u,f.s+.75,f.t)-surfaceLevel(f.u,f.s-.75,f.t))/1.5
 const closing=Math.max(0,(f.speed*(slope+.32*face)-vy)/Math.sqrt(1+slope*slope))
 const force=clamp(closing/20.5,.32,1.12)
 const side=clamp(f.roll*5-f.vel*.05,-.9,.9)
 f.air=null;f.airSpeed=0;f.y=river(f.s)
 f.force=force;f.impact=1;f.impactSide=side;f.landing=force
 f.speed*=1-.205*force
 buoyancy(f,0,true)
 f.heave=water-f.y
 f.up=-Math.min(6.5,closing*.32)
 f.spin=-2.25*force;f.bankRate=-side*force*1.7
 f.pressure=force
 burst(f,force,side)
 f.wet=clamp(f.wet+.45*force)
 f.film=Math.max(f.film,1.143*force)
 return true
}

export function wetness(f,dt){
 let mist=0
 for(const [at,side,,span] of falls){
  if(Math.abs(at-f.s)>32)continue
  const d=Math.hypot(f.s-at,(width(at)-2)*side-f.u)
  mist=Math.max(mist,1-smooth(2,span+9,d))
 }
 const wash=f.leftWash+f.rightWash
 f.mist=mist
 f.wet=clamp(f.wet+dt*(mist*.69+wash*.37-f.wet*(.25+.006*f.speed)))
 f.film=approach(f.film,0,2.3,dt)
 f.landing=approach(f.landing,0,4.2,dt)
}
