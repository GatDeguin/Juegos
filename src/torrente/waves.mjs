import {rough,clamp} from './course.mjs'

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
void wave(inout vec3 offset,inout vec3 jac,vec2 p,float t,float amount,vec2 d,float k,float h,float q,float omega){
 float phase=k*dot(d,p)-omega*t;
 float y=amount*h*sin(phase);
 offset+=vec3(d.x,0.,-d.y)*q*amount*h*cos(phase)+vec3(0.,y,0.);
 jac-=q*k*y*vec3(d.x*d.x,d.x*d.y,d.y*d.y);
}
vec3 swell(vec2 p,float t,float amount,out float determinantXZ){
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
 return gain*sum+amount*(.147*standing+.078*ridge)
}

// Vertical restoring forces and torques of four contact points. The mass
// response filters short ripples. Release the probes in free fall.
export function buoyancy(){
 const body={heave:0,pitch:0,roll:0},velocity={heave:0,pitch:0,roll:0}
 function spring(key,target,dt,reset){
  if(reset){body[key]=target;velocity[key]=0;return}
  const steps=Math.ceil(Math.min(.1,dt)*120)
  for(let i=0;i<steps;i++){
   const h=Math.min(.1,dt)/steps
   velocity[key]+=(165*(target-body[key])-20*velocity[key])*h
   body[key]+=velocity[key]*h
  }
 }
 return (f,dt,reset)=>{
  const {u,s,t}=f
  const at=(x,z)=>f.air?0:surfaceLevel(u+x,s+z,t)
  const a=at(-.72,1.02),b=at(.72,1.02),c=at(-.72,-.83),d=at(.72,-.83)
  spring('heave',(a+b+c+d)*.25,dt,reset)
  spring('pitch',clamp((a+b-c-d)/3.7,-.16,.16),dt,reset)
  spring('roll',clamp((b+d-a-c)/2.88,-.16,.16),dt,reset)
  return body
 }
}
