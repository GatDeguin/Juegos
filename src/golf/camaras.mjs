// Encuadre: golfista en el tercio izquierdo con aire hacia el objetivo,
// festejo en cámara y franjas de cine.
import * as T from 'three'
import {st} from './estado.mjs'
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),UP=V(0,1,0)

export function followBall(d,ball,height){
 if(d.putt){
  // En el green, la cámara espera al costado de la línea de juego.
  // Los putts largos conservan seguimiento sólo entre ambos extremos.
  const side=d.golfer.F
  const wide=d.cam.aspect>1.15
  d.tPos.copy(ball)
  const end=d.sim?.end,origin=d.addrBall
  if(end&&origin){
   const dx=end[0]-origin.x,dz=end[2]-origin.z,len=Math.hypot(dx,dz)
   const pad=Math.min(.48,len*.5)
   const dist=len>1e-6?T.MathUtils.clamp(((ball.x-origin.x)*dx+(ball.z-origin.z)*dz)/len,pad,len-pad)/len:0
   d.tPos.x=origin.x+dx*dist
   d.tPos.z=origin.z+dz*dist
  }
  d.tPos.addScaledVector(side,wide?1.13:1.55).addScaledVector(d.T,-.54)
  d.tPos.y=height(d.tPos.x,d.tPos.z)+(wide?.87:1.1)
  d.tLook.copy(ball).addScaledVector(d.T,.13)
  d.tLook.y=height(ball.x,ball.z)+.02
  d.tFov=wide?38:49
  d.k=18
 }else{
  d.tPos.copy(d.landCam)
  d.tLook.copy(ball)
  // Al inclinarse la visual hacia el cielo, abrir la toma y dejar la bola
  // en el tercio superior para conservar horizonte y parte del fairway.
  const range=Math.max(1,Math.hypot(ball.x-d.tPos.x,ball.z-d.tPos.z))
  const angle=Math.atan2(ball.y-d.tPos.y,range)
  const tilt=Math.max(0,angle)
  const deg=T.MathUtils.radToDeg
  // Curva de zoom continua en la transición entre el arco y la caída.
  const framing=T.MathUtils.clamp(deg(2*Math.atan(9/range)),17,40)
  const loft=Math.min(56,19+1.35*deg(tilt))
  const blend=Math.max(0,4-Math.abs(framing-loft))
  d.tFov=Math.max(framing,loft)+blend*blend/16
  d.tLook.y=d.tPos.y+range*Math.tan(angle-Math.min(tilt*.7,T.MathUtils.degToRad(.30*d.tFov)))
  d.k=10
 }
 if(!d._cutDone){d._cutDone=true;d.cut()}
}

export function frameCameras(d){
 const frame=d.frame
 d.frame=function(ball,ang,putt){
  frame.call(this,ball,ang,putt)
  const t=V(Math.sin(ang),0,Math.cos(ang)),r=V().crossVectors(t,UP),m=this.camMode,wide=this.cam.aspect>1.15
  if(!wide||st.api.tracker?.ok)return
  if(m==='third'){
   // Desde el hombro derecho la bandera queda por fuera de la visera.
   // El eje de la cámara sigue pasando junto a la pelota.
   this.tPos.addScaledVector(r,.88)
   this.tLook.addScaledVector(r,putt?-.34:-3.45)
   this.tPos.y+=putt?.18:.15
   this.tLook.y-=putt?.17:1.12
  }
  else if(m==='tv'){this.tPos.addScaledVector(t,.35).addScaledVector(r,.75);this.tLook.addScaledVector(t,.8);this.tLook.y-=.13}
  else if(m==='cine'){const c=V().subVectors(this.tLook,this.tPos).cross(UP).normalize(),s=c.dot(t);const o=V().subVectors(this.tPos,this.tLook).setY(0).normalize();this.tPos.addScaledVector(o,.7);this.tLook.addScaledVector(c,.5*Math.sign(s||1)*Math.min(1,Math.abs(s)*2+.3));this.tLook.y-=.14}
 }
}
let bars=0
export function cameraTick(api,mood,dt,match){
 const a=api.A,d=api.director,g=api.golfer,p=api.post?.params
 // Después de embocar, la cámara busca a quien festeja.
 if(a.state==='holed'&&mood.joy>.5&&mood.t>1.75&&g.G){
  if(!mood.cut){
   mood.cut=true;const wide=api.camera.aspect>1.15,b=g.T.clone().multiplyScalar(.75).addScaledVector(g.F,.65).normalize(),s=V().crossVectors(b,UP)
   d.mode='free';d.tPos.copy(g.G).addScaledVector(b,4.4);d.tPos.y=Math.max(api.height(d.tPos.x,d.tPos.z)+.5,g.G.y+.72)
   d.tLook.copy(g.G).addScaledVector(s,wide?.72:0);d.tLook.y=g.G.y+1.2;d.tFov=wide?34:50;d.k=1.1;d.focusTarget=g.G.clone().add(V(0,1.3,0));d.cut()
  }
  d.tPos.addScaledVector(V().subVectors(d.tLook,d.tPos).normalize(),dt*.11)
 }
 // Si alguien cae, la cámara lo mira.
 if(mood.fall&&a.state==='settle'&&!mood.cut&&d.camMode!=='pov'){
  mood.cut=true;const s=V().crossVectors(g.F,UP);d.mode='free';d.tPos.copy(g.G).addScaledVector(g.F,3.6).addScaledVector(s,1.2);d.tPos.y=Math.max(api.height(d.tPos.x,d.tPos.z)+.5,g.G.y+1.15)
  d.tLook.copy(g.G).addScaledVector(g.F,-.4);d.tLook.y=g.G.y+.62;d.tFov=38;d.k=1.5;d.focusTarget=g.G.clone().add(V(0,.8,0));d.cut()
 }
 if(!p)return
 const want=!api.test&&(a.state==='intro'&&!a.title||d.camMode==='cine'||a.state==='holed'&&mood.cut)&&api.camera.aspect>1.4?.075:0
 bars+=(want-bars)*(1-Math.exp(-dt*3));p.bars=bars<.001?0:bars;void match
}
