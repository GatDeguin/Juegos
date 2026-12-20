// Encuadre: golfista en el tercio izquierdo con aire hacia el objetivo,
// festejo en cámara y franjas de cine.
import * as T from 'three'
import {st} from './estado.mjs'
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),UP=V(0,1,0)

export function frameCameras(d){
 const frame=d.frame
 d.frame=function(ball,ang,putt){
  frame.call(this,ball,ang,putt)
  const t=V(Math.sin(ang),0,Math.cos(ang)),r=V().crossVectors(t,UP),m=this.camMode,wide=this.cam.aspect>1.15
  if(!wide||st.api.tracker?.ok)return
  if(m==='third'){this.tPos.addScaledVector(r,putt?.34:.5);this.tLook.addScaledVector(r,putt?.25:.4)}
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
