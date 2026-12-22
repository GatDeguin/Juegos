import {bank,center,clamp,elevation,grade,heading,lip,ramps,split,stairs} from './race.mjs'

// La simulación sigue el centro de la bici. El dibujo necesita dos apoyos
// separados 1,26 m. El suelo usa las mismas huellas de 50 cm que city.segment.
export function pavement(s,x,r){
  const h=stairs(s)?elevation(Math.floor(2*s)/2):elevation(s)
  // Prolongar el labio bajo el eje delantero hasta el despegue del chasis.
  if(r.x>=split&&r.s<=lip&&s>736&&s<=lip+1.2)return h+(s-736)*.225
  const kicker=ramps.find(d=>r.s<=d&&s>d-5&&s<=d+1.2)
  return h+bank(s,x-center(s))+(kicker?(s-kicker+5)*.19:0)
}
const arc=Array.from({length:21},(_,i)=>{
  const a=(i-10)*.095
  return [.37*Math.sin(a),.37*(1-Math.cos(a))]
})

// En la base YXZ de la bici, recorrer el arco inferior y buscar el mínimo
// desplazamiento vertical que deja la cubierta por encima de cada peldaño.
export function support(r,pitch,yaw,roll,offset){
  const cp=Math.cos(pitch),sp=Math.sin(pitch),cy=Math.cos(yaw),sy=Math.sin(yaw)
  const cr=Math.cos(roll),sr=Math.sin(roll),origin=center(r.s)+r.x
  let best=-Infinity,contact,prior
  function probe(u,h){
    const z=offset+u,dy=h*cr*cp-z*sp,dz=h*cr*sp+z*cp
    const x=origin+dz*sy-h*sr*cy,s=r.s-dz*cy-h*sr*sy
    const y=pavement(s,x,r)
    if(y-dy>best){best=y-dy;contact={x,y,z:-s,height:best}}
    return s
  }
  for(const [u,h] of arc){
    const s=probe(u,h)
    // La arista del escalón puede quedar entre dos muestras de la goma.
    if(prior&&stairs(s)&&Math.floor(2*s)!==Math.floor(2*prior)){
      let lo=u-.036,hi=u
      for(let j=0;j<9;j++){
        const t=(lo+hi)/2,b=.37-Math.sqrt(Math.max(0,.37**2-t*t))
        if(probe(t,b)<Math.floor(prior*2)/2)hi=t
        else lo=t
      }
    }
    prior=s
  }
  return contact
}

export function fitBike(r){
  const yaw=-heading(r.s)-r.steer*.12,roll=-r.lean
  let pitch=grade(r.s),rear,front
  for(let i=0;i<4;i++){
    rear=support(r,pitch,yaw,roll,.61)
    front=support(r,pitch,yaw,roll,-.65)
    const delta=front.height-rear.height
    if(Math.abs(delta)<.0003||i===3)break
    pitch+=clamp(delta/1.26,-.29,.29)
  }
  return {pitch,yaw,roll,y:(rear.height+front.height)/2,rear,front}
}
