// La escala se estima respecto de la postura de cada jugador. Los hombros
// siguen disponibles cuando la cintura sale de cuadro al acercarse.
const unit=x=>Math.min(1,Math.max(0,x))
const ease=x=>x*x*(3-2*x)

export function torsoHeight(q){
 const a=q.lm[23],b=q.lm[24]
 if(!a||!b||Math.min(a.visibility??1,b.visibility??1)<.55||Math.max(a.y,b.y)>.99)return 0
 const height=(a.y+b.y)*.5-q.sy
 return height>.1?height:0
}

export function readAdvance(p,q,dt){
 const shoulders=q.sw/p.sw0,torso=torsoHeight(q)
 let scale=shoulders
 if(p.torso0&&torso){
  const ratio=torso/p.torso0
  // Al girar para un revés se acorta la proyección de un hombro al otro.
  // Limitamos la influencia del eje que se estira sin que cambie el otro.
  if(shoulders<ratio-.07&&p.bodyScale>1.06)scale=Math.min(ratio,p.bodyScale+.015)
  else scale=.66*Math.min(shoulders,ratio+.08)+.34*Math.min(ratio,shoulders+.08)
 }
 const prev=p.bodyScale??1
 const rate=Math.abs(scale-prev)>.045?22:11
 p.bodyScale=prev+(Math.min(1.36,Math.max(.84,scale))-prev)*(1-Math.exp(-rate*dt))
}

// Objetivo de frenado de una dejada. El camino viene del mismo integrador
// que resuelve la pelota, con el giro y el rozamiento de esta cancha.
export function shortBall(path,side,baseline){
 let first=null,peak=null,second=null
 for(const q of path){
  if(q.event===2||q.event===4)break
  if(q.b===2){second=q;break}
  if(q.b===1){
   if(!first)first=q
   if(!peak||q.y>peak.y)peak=q
  }
 }
 if(!second||!first||side*first.z<=0||side*first.z>6.4||side*second.z>baseline-.7)return null
 // En un pique alto conviene interceptar en subida, sin esperar al ápice.
 const height=Math.min(.94,peak.y*.87)
 const q=path.find(v=>v.b===1&&v.y>=height)??peak
 const forward=side*(second.z-first.z)>0
 return Math.max(.82,side*q.z+(forward?.05:-.04))
}

export function depthTarget(scale,limit,brake){
 // Una zona muerta absorbe el balanceo en reposo. Con ayuda basta un paso
 // más chico para llegar al pique, sin corregir el eje lateral ni la mano.
 if(brake!=null)return brake*ease(unit((scale-1.045)/.10))
 const u=unit((scale-1.05)/.20)
 return limit*u*ease(Math.min(1,u*4))
}

export function moveDepth(p,target,dt,traction){
 // Aceleración finita y frenado antes del destino, aun si la pose cambia
 // bruscamente o se recupera la detección después de una oclusión.
 const steps=Math.ceil(dt*120),h=dt/steps
 const sprint=p.brake!=null&&target>p.zf
 const acc=(sprint?46:42)*traction
 let speed=-p.vz*p.side
 for(let i=0;i<steps;i++){
  const dx=target-p.zf,d=Math.abs(dx)
  const want=Math.sign(dx)*Math.min(dx>0?(sprint?10.45:9.3):8.6,Math.sqrt(2*acc*d)*.93,d*15)
  speed+=Math.max(-acc*h,Math.min(acc*h,want-speed))
  p.zf+=speed*h
 }
 p.vz=-speed*p.side
}
