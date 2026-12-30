import * as T from 'three'

// Cadena elástica de la cola del pañuelo. El viento llega primero al cuello.
// El movimiento se integra en metros en pasos de 1/120, también al pausar a 30 Hz.
export function scarfFlight(){
 const nodes=Array.from({length:13},()=>new T.Vector3())
 const speed=nodes.map(()=>new T.Vector3())
 let previous=-1
 function advance(t,rain){
   if(t===previous)return
   if(t===0||previous<0||t<previous){
     for(let i=0;i<nodes.length;i++){
       nodes[i].setScalar(0);speed[i].setScalar(0)
     }
     previous=t
     return
   }
   const span=Math.min(t-previous,.15),steps=Math.ceil(span*120),dt=span/steps
   for(let n=0;n<steps;n++){
     for(let i=1;i<nodes.length;i++){
       const u=i/12,p=nodes[i],v=speed[i],left=nodes[i-1],right=nodes[i+1]||p
       const travel=t-span+n*dt-.42*u
       const gust=Math.sin(travel*3.1)+.36*Math.sin(travel*7.8)+.18*Math.sin(travel*14.1)
       const lift=(rain?1:.42)*u*(1-.3*u)
       const load=1.9*lift
       const sx=370*(left.x+right.x-2*p.x),sy=370*(left.y+right.y-2*p.y)
       v.x+=dt*(sx+load*(Math.sin(travel*3.97)+.54*gust)-69*p.x-6.6*v.x)
       v.y+=dt*(sy+load*(gust+.36*Math.sin(travel*10.1)) -53*p.y-7.2*v.y)
       v.z+=dt*(260*(left.z+right.z-2*p.z)+lift*Math.sin(travel*5.17)-66*p.z-6*v.z)
     }
     for(let i=1;i<nodes.length;i++)nodes[i].addScaledVector(speed[i],dt)
   }
   previous=t
 }
 return {nodes,advance}
}
