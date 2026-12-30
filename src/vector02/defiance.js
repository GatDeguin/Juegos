import {Vector3} from 'three'
import {clearPulse} from './patrol.js'
import {barrierHit} from './cover.js'

const V=()=>new Vector3()

// Los viajeros no forman parte de la lista de objetivos del jugador.
// Comprobar también sus corredores antes de disparar una réplica escénica.
export function canSee(g,cast,from,to,except){
 const {x,y,z}=from,dx=to.x-x,dz=to.z-z
 if(!clearPulse(g,x,y,z,to.x,to.y,to.z))return false
 for(const bay of g.docks||[]){
   if(!dx&&Math.abs(x-bay.x)>bay.w*.5||!dz&&Math.abs(z-bay.z)>.96)continue
   const a=dx?(bay.x-x)/dx:0,b=dz?(bay.z-z)/dz:0
   const w=.5*bay.w/Math.abs(dx),h=.96/Math.abs(dz)
   const entry=Math.max(0,a-w,b-h),leave=Math.min(1,a+w,b+h)
   if(entry<leave&&y+(to.y<y?leave:entry)*(to.y-y)<2.55)return false
 }
 const d=dx*dx+dz*dz
 for(const q of cast){
   if(q===except||q.y>0||q.z>-.55)continue
   const t=Math.max(0,Math.min(1,((q.x-x)*dx+(q.z-z)*dz)/Math.max(.001,d)))
   if(y+t*(to.y-y)>1.77*q.scale-.42*q.duck)continue
   if((x+t*dx-q.x)**2+(z+t*dz-q.z)**2<.31**2)return false
 }
 return true
}

export function react(p,delay,fear){
 // Una ráfaga no debe reiniciar indefinidamente el tiempo de reacción.
 if(!p.fear||delay<p.lag)p.lag=delay
 p.fear=Math.max(p.fear,fear)
}

// Un solo desafío por escena. El adulto arroja lo que lleva en la mano y
// busca refugio. Si Vector interviene a tiempo, el emisor queda inutilizado.
export function defiance(cast){
 let state=null,used=false
 const from=V(),to=V(),prev=V(),dir=V()
 const flask={pos:V(),roll:0}
 function candidate(g,p,u){
   if(!p.carried||used||g.reduced||!g.t||p.flight||p.guided||p.protect||p.y||p.z< -10.2||
      p.job==='seat'||p.job==='porter'||p.aside!==undefined||u.next<2.06)return false
   const d=Math.hypot(p.x-u.x,p.z-u.z)
   return d>1.45&&d<6.5&&p.z>u.z-1.9
 }
 function begin(g,p,u){
   used=true
   state={p,u,time:g.t,flight:0,release:0,rest:0,ended:0}
 }
 function ready(g){
   if(!state)return
   const s=state,{u,p}=s
   const age=g.t-s.time
   if(g.phase!=='fight'||g.shutdown||u.stun||!u.hp||u.inside||u.damage?.head||u.warn>.26){
     if(!s.release){p.hurl=p.follow=0;p.planted=false;state=null;return}
     s.cancel=true
   }
   p.planted=!s.ended&&!s.cancel
   p.hurl=age<.7?age:0
   p.follow=age<.7?Math.sin(Math.max(0,age-.24)/.46*Math.PI):0
   if(p.planted)p.flight=0
 }
 function show(g,kit){
   if(!state)return
   const s=state,{p,u}=s,t=g.t
   if(!s.release){
     if(t-s.time<.416)return
     flask.item=p.carried.item
     p.carried=null
     flask.pos.copy(p.hand);flask.roll=-p.hurl
     from.copy(p.hand)
     to.set(u.x,u.y+u.weak-.4*u.duck,u.z)
     s.release=t
     s.flight=.27+from.distanceTo(to)*.047
     g.emit('snap',g.project(from.x,from.y,from.z))
   }
   const a=Math.min(1,(t-s.release)/s.flight)
   if(!s.contact){
     prev.copy(flask.pos)
     flask.pos.lerpVectors(from,to,a)
     flask.pos.y+=4.905*s.flight*s.flight*a*(1-a)
     dir.subVectors(flask.pos,prev)
     let first=Infinity
     for(const b of g.boxes)first=Math.min(first,barrierHit(b,prev.x,prev.y,prev.z,dir.x,dir.y,dir.z))
     if(first<1||a>=1){
       const wall=first<1
       if(wall)flask.pos.copy(prev).addScaledVector(dir,first)
       s.contact=t
       from.copy(flask.pos)
       const glanced=Math.hypot(u.x-from.x,u.z-from.z)<.52
       s.bounce=wall||u.hp&&glanced
       if(s.bounce){
         if(!wall){u.flaskAt=t;u.flaskSide=p.side}
         g.flaskImpact=from.clone()
         g.emit('ricochet',g.project(from.x,from.y,from.z))
       }
     }
   }
   if(s.contact){
     const elapsed=t-s.contact
     if(!s.rest){
       flask.pos.copy(from)
       flask.pos.y+=elapsed*((s.bounce?1.28:-1.55)-4.905*elapsed)
       flask.pos.z+=elapsed*(s.bounce?.72:-.23)
       flask.pos.x+=elapsed*(s.bounce?p.side: -p.side)*.59
       const floor=flask.item==='thermos'||flask.item==='pack'?.069:.039
       if(flask.pos.y<floor){
         flask.pos.y=floor;s.rest=t
         g.emit('snap',g.project(flask.pos.x,.076,flask.pos.z))
       }
     }
     if(!s.ended&&(s.cancel||elapsed>.11)){
       s.ended=t;p.planted=false;p.flight=p.exit?t+.054:0
       react(p,0,2.61)
       const eye=u.sensorOrigin||u.muzzle
       // El pulso apunta al piso junto a los pies del viajero.
       // La posición final queda fijada en el piso, aun si corre.
       if(!s.cancel&&eye&&u.scanning===p){
         const clear=[[.49,.29],[.52,-.31],[.58,-.56],[.64,.08]].some(([w,d])=>{
           to.set(p.x-w*p.side,.031,p.z+d)
           return canSee(g,cast,eye,to)
         })
         if(clear){
           const cue=g.civilPulse={from:V().copy(eye),to:to.clone(),duration:.235,side:p.side,kind:u.kind,thrown:false}
           g.emit('throw',g.project(eye.x,eye.y,eye.z),cue)
           for(const q of cast){
             const d=Math.hypot(q.x-p.x,q.z-p.z)
             if(d<3.6)react(q,.048*d,1.7+q.delay)
           }
         }
       }
     }
   }
   flask.roll=s.rest?Math.PI/2:15.7*(t-s.release)
   kit.flask(flask)
 }
 return {begin,candidate,ready,show}
}
