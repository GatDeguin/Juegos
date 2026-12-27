import {bank,center,clamp,elevation,grade,heading,lip,ramps,split,stairs,catchAt,gap,surface,half} from './race.mjs'

// Igual que el mapa de normales: aproximar los resaltes por la luminancia
// del adoquín. Filtrar a unos 3 cm y promediar la huella, sin inventar ruido.
export function pavingProfile(image){
  const canvas=document.createElement('canvas'),size=128
  canvas.width=canvas.height=size
  const ctx=canvas.getContext('2d')
  ctx.translate(0,size);ctx.scale(1,-1)
  ctx.drawImage(image,0,0,size,size)
  const pixels=ctx.getImageData(0,0,size,size).data
  const h=new Float32Array(size*size)
  let mean=0
  for(let i=0;i<h.length;i++)mean+=h[i]=(pixels[i*4]+2*pixels[i*4+1]+pixels[i*4+2])/1020
  mean/=h.length
  const get=(x,y)=>h[(x&127)+size*(y&127)]
  return (x,s)=>{
    const u=x*32-.5,v=s*32-.5,a=Math.floor(u),b=Math.floor(v)
    const row=k=>get(a,k)*(1-u+a)+get(a+1,k)*(u-a)
    const light=row(b)*(1-v+b)+row(b+1)*(v-b)
    return clamp((light-mean)*.039,-.005,.005)
  }
}

// El tablero usa 16 tablones en 3,2 m. El puente, el recibidor y la calle
// proceden de los mismos límites de carril que city.segment.
export function tread(p,stone){
  const s=-p.z,x=p.x-center(s)
  if(stairs(s))return 0
  const wood=s<14||s>=570&&s<736||s>=736&&s<lip&&x>=split||
    s>=catchAt&&s<772&&Math.abs(x-(772-s)*.069)<1.68||ramps.some(d=>s>d-5&&s<=d)
  if(wood){
    const row=s*5,edge=Math.abs(row-Math.round(row))
    return .0012-.0038*Math.exp(-180*edge*edge)
  }
  if(!stone)return 0
  return .25*(stone(p.x,s-.03125)+2*stone(p.x,s)+stone(p.x,s+.03125))
}

// Las cubiertas cargan por separado. El amortiguador alcanza su primera
// extensión después del máximo de compresión y se asienta sin acumular fase.
export function suspension(r,fit,stone){
  const age=r.touchdown?Math.max(0,r.t-r.touchdown.at):1
  const load=r.touchdown?.load||0
  const rebound=load*.031*Math.exp(-7*Math.max(0,age-.13))*Math.sin(24*clamp(age-.13,0,Math.PI/24))
  const rear=fit?tread(fit.rear,stone):0,front=fit?tread(fit.front,stone):0
  const brake=r.transfer??r.brake*clamp(r.v/11)
  const compression=fit?.004+.005*r.shock+.002*r.load:0
  const frontSag=compression+(fit?.003*brake:0)
  const rearSag=compression-(fit?.002*brake:0)
  const lift=fit?load*.034*(1-clamp(age/.06))**2:0
  return {rear,front,frontSag,rearSag,lift,rebound,brake}
}

export function airbornePitch(r,pov){
  const clear=gap(r.s,r.x)?1:clamp((r.y-surface(r.s,r.x))/.55)
  const age=r.t-(r.takeoff?.at??0)
  const start=r.takeoff?.kind==='tram'?.225:r.takeoff?.kind==='ramp'?.19:0
  const opening=1-clamp(age/.135)
  const nose=r.touchdown?0:clamp(-r.vy*.14)*.027*(1-clear)
  const angle=clamp(r.vy*.055,-.32,.26)*clear*(pov?.5:1)-nose
  return angle+(start-angle)*opening*opening
}

// En el roce la rueda sigue casi paralela al borde. El manillar ya no
// apunta dentro de la baranda cuando la velocidad transversal es nula.
export const steeringRoom=r=>clamp((half(r.s)-Math.abs(r.x)-.575)/.92)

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
  const yaw=-heading(r.s)-r.steer*.12*steeringRoom(r),roll=-r.lean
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
