// Direction, wavelength (m), amplitude (m), horizontal excursion (m).
// Sum of k*excursion < 1 keeps the horizontal map invertible.
export const waves=[
 [.37,26,.23,.71],[-.43,17,.138,.39],[.86,11,.094,.265],[-1.16,8.6,.066,.18],[.07,6.7,.042,.116]
].map(([a,length,height,travel])=>{
 const k=Math.PI*2/length
 return {x:Math.cos(a),z:Math.sin(a),k,omega:Math.sqrt(9.81*k),height,travel}
})

// Steady-state response of a floating slab to each incident wave. The mass
// per waterplane area is rho*draft, the hydrostatic stiffness is rho*g.
// Analytic damping avoids a history dependency when scrubbing a replay.
export function buoyancy(x,z,radius,draft){
 const frequency=Math.sqrt(9.81/draft)
 const modes=waves.map(w=>{
  const ratio=w.omega/frequency
  const lag=Math.atan2(.95*ratio,1-ratio*ratio)
  const gain=Math.exp(-.11*(w.k*radius)**2)/Math.hypot(1-ratio*ratio,.95*ratio)
  return {...w,phase:w.k*(w.x*x+w.z*z)+lag,gain}
 })
 return (t,pose)=>{
  let y=0,dx=0,dz=0,u=x,v=z
  for(const w of modes){
   const phase=w.phase-w.omega*t,c=Math.cos(phase)*w.gain
   y+=w.height*w.gain*Math.sin(phase)
   dx+=w.x*c*w.height*w.k;dz+=w.z*c*w.height*w.k
   u+=w.travel*c*w.x;v+=w.travel*c*w.z
  }
  return Object.assign(pose,{x:u,y,z:v,dx,dz})
 }
}

// Clip by all perpendicular bisectors in slab coordinates. The unseparated
// cells tile the original ice plate exactly, even at the outer edges.
export function fracture(outline,seeds){
 return seeds.map(([x,y],i)=>{
  let polygon=outline
  for(let j=0;j<seeds.length&&polygon.length;j++){
   if(j===i)continue
   const [u,v]=seeds[j],a=u-x,b=v-y,c=.5*(a*(u+x)+b*(v+y))
   const cut=[]
   let p=polygon.at(-1),h=p[0]*a+p[1]*b-c
   for(const q of polygon){
    const d=q[0]*a+q[1]*b-c
    if((d<0)!==(h<0)){
     const t=h/(h-d)
     cut.push([p[0]+t*(q[0]-p[0]),p[1]+t*(q[1]-p[1])])
    }
    if(d<0)cut.push(q)
    p=q;h=d
   }
   polygon=cut
  }
  return polygon
 })
}
