// Three oblique Gerstner trains. Coordinates are cross-shore and distance
// travelled, both in metres. The board probes sample the deformed surface.
const depth=1.85
export const trains=[
  [.043,1.48,.94,1],
  [.023,-2.03,1.71,-1],
  [.011,.71,3.55,1]
].map(([a,kx,kd,sign])=>{
  const k=Math.hypot(kx,kd)
  return {a,kx,kd,w:sign*Math.sqrt(9.81*k*Math.tanh(k*depth)),steep:a*k,radius:a/k}
})

// Parametric sheet. Q grows offshore and fades before the breaking wall.
// For constant Q, sum(Q*k*a) < 1 bounds the deformation away from folding.
function chop(x){
 const v=Math.max(0,Math.min(1,(x-.51)/.588))
 const r=Math.max(0,Math.min(1,(-x-1.35)/4))
 return (.83+1.86*r*r*(3-2*r))*(1-v*v*(3-2*v))
}
export function orbit(x,d,t){
 let dx=0,dd=0,h=0,xx=0,zz=0,xz=0
 const q=chop(x)
 for(const {a,kx,kd,w,steep} of trains){
   const k=steep/a,theta=x*kx+d*kd-w*t
   const c=Math.cos(theta)*a/k,b=Math.sin(theta)*a
   h+=b;dx+=kx*c;dd+=kd*c
   xx-=kx*kx*b/k;zz-=kd*kd*b/k;xz-=kx*kd*b/k
 }
 const dq=(chop(x+.0001)-chop(x-.0001))*5000
 return {x:x+q*dx,d:d+q*dd,height:h,
   jacobian:(1+q*xx+dq*dx)*(1+q*zz)-q*xz*(q*xz+dq*dd)}
}
export function swell(x,d,t){
 // Invert the orbit under a particular point on the hull. Solve using
 // fixed-point iteration in the near field, with no allocations per probe.
 let u=x,v=d,h=0
 // Beyond the breaking face q is zero, so the initial guess is exact.
 if(x<1.098)for(let step=0;step<4;step++){
   let dx=0,dd=0
   const q=chop(u)
   for(let i=0;i<trains.length;i++){
     const {radius,kx,kd,w}=trains[i]
     const r=radius*Math.cos(u*kx+v*kd-w*t)
     dx+=kx*r;dd+=kd*r
   }
   const next=x-dx*q,along=d-dd*q
   const converged=Math.abs(next-u)+Math.abs(along-v)<.00002
   u=next;v=along
   if(converged)break
 }
 for(let i=0;i<trains.length;i++){
   const {a,kx,kd,w}=trains[i]
   h+=a*Math.sin(u*kx+v*kd-w*t)
 }
 return h
}
export const swellShader=`
 // Vertical height and two horizontal displacements from one phase.
 vec3 orbitAt(float x,float d,float t){
   vec3 motion=vec3(0.);
   ${trains.map(({a,kx,kd,w,steep})=>`{
     float theta=x*(${kx})+d*${kd}-t*(${w});
     float radius=cos(theta)*${a*a/steep};
     motion+=vec3(radius*(${kx}),${a}*sin(theta),radius*${kd});
   }`).join('\n')}
   return motion;
 }`

// Store the forcing, not a full water mesh for every frame. A moving ride
// keeps three seconds. Keep the whole deceleration when a rider goes down.
export function pressureHistory(previous,s){
 if(s.tick%2)return previous
 const {tick,d,x,dx,speed,heading,lean,air,load,splash,bank,compress,
   age,impact,entryX,entryD,entrySpeed,wind}=s
 const event={tick,d,x,dx,speed,heading,lean,air,load,splash,bank,compress,
   age,impact,entryX,entryD,entrySpeed,wind}
 return [event,...(s.origin?previous:previous.slice(0,89))]
}
