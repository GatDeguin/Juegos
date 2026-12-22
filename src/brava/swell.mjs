// Three oblique trains in metres. The dispersion relation and the weak
// second harmonic are shared by the deck probes, spray and GPU mesh.
const depth=1.85
export const trains=[
  [.043,1.48,.94,1],
  [.023,-2.03,1.71,-1],
  [.011,.71,3.55,1]
].map(([a,kx,kd,sign])=>{
  const k=Math.hypot(kx,kd)
  return {a,kx,kd,w:sign*Math.sqrt(9.81*k*Math.tanh(k*depth)),steep:a*k}
})
export function swell(x,d,t){
 let level=0
 for(let i=0;i<trains.length;i++){
   const {a,kx,kd,w,steep}=trains[i]
   const u=Math.sin(x*kx+d*kd-w*t)
   level+=a*(u+steep*(u*u-.5))
 }
 return level
}
export const swellShader=`
 float gravitySwell(float x,float d,float t){
   float level=0.;
   ${trains.map(({a,kx,kd,w,steep})=>`{
     float u=sin(x*(${kx})+d*${kd}-t*(${w}));
     level+=${a}*(u+${steep}*(u*u-.5));
   }`).join('\n')}
   return level;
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
