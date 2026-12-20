// Cuerpos rígidos para la utilería y ragdoll activo para el golfista.
import * as T from 'three'
import {st} from './estado.mjs'
import {L,solve} from './cuerpo.mjs'

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),G=9.81,UP=V(0,1,0)
const t1=V(),t2=V(),t3=V(),t4=V(),q1=new T.Quaternion()

// Caja con contactos en las ocho esquinas, impulsos con fricción y reposo.
export class Body{
 constructor(mesh,half,mass=1,offset=V()){
  Object.assign(this,{mesh,half,mass,offset,v:V(),w:V(),sleep:true,still:0,e:.28,mu:.62})
  this.p=mesh.position.clone().add(offset.clone().applyQuaternion(mesh.quaternion));this.q=mesh.quaternion.clone()
  const {x,y,z}=half,k=mass/3;this.iI=V(1/(k*(y*y+z*z)),1/(k*(x*x+z*z)),1/(k*(x*x+y*y)))
  this.c=[];for(const a of [-1,1])for(const b of [-1,1])for(const c of [-1,1])this.c.push(V(a*x,b*y,c*z))
 }
 invI(v){return v.applyQuaternion(q1.copy(this.q).invert()).multiply(this.iI).applyQuaternion(this.q)}
 impulse(j,at){ // j en N·s aplicado en un punto del mundo
  this.v.addScaledVector(j,1/this.mass);this.w.add(this.invI(t4.subVectors(at,this.p).cross(j)));this.sleep=false;this.still=0
 }
 step(dt){
  if(this.sleep)return
  this.v.y-=G*dt;this.v.multiplyScalar(Math.exp(-.12*dt));this.w.multiplyScalar(Math.exp(-.5*dt))
  const h=st.api.height;let touch=0
  for(let it=0;it<4;it++)for(const c of this.c){
   const r=t1.copy(c).applyQuaternion(this.q),x=this.p.x+r.x,z=this.p.z+r.z,pen=h(x,z)-(this.p.y+r.y);if(pen<-.002)continue
   if(!it)touch++
   const n=t2.set(h(x-.15,z)-h(x+.15,z),.3,h(x,z-.15)-h(x,z+.15)).normalize().clone(),R=r.clone(),u=V().crossVectors(this.w,R).add(this.v),vn=u.dot(n)
   const K=d=>1/this.mass+V().crossVectors(this.invI(V().crossVectors(R,d)),R).dot(d)
   const jn=Math.max(0,-(1+(vn<-.6?this.e:0))*vn+Math.max(0,pen-.004)*4)/K(n)
   if(jn>0){
    const j=n.clone().multiplyScalar(jn),t=u.addScaledVector(n,-vn),tl=t.length()
    if(tl>1e-4){t.divideScalar(tl);j.addScaledVector(t,-Math.min(this.mu*jn,tl/K(t)))}
    this.v.addScaledVector(j,1/this.mass);this.w.add(this.invI(V().crossVectors(R,j)))
   }
  }
  this.p.addScaledVector(this.v,dt);const a=this.w.length()
  if(a>1e-5)this.q.premultiply(q1.setFromAxisAngle(t1.copy(this.w).divideScalar(a),a*dt)).normalize()
  this.still=touch>1&&this.v.lengthSq()+this.w.lengthSq()*.05<.012?this.still+dt:0;if(this.still>.5){this.sleep=true;this.v.set(0,0,0);this.w.set(0,0,0)}
 }
 sync(){this.mesh.quaternion.copy(this.q);this.mesh.position.copy(this.p).sub(t1.copy(this.offset).applyQuaternion(this.q));this.mesh.updateMatrix()}
}

export class World{
 constructor(){this.bodies=[];this.acc=0}
 add(b){this.bodies.push(b);return b}
 update(dt){
  this.acc=Math.min(this.acc+dt,.1);const s=1/120
  while(this.acc>=s){this.acc-=s;for(const b of this.bodies)b.step(s)}
  for(const b of this.bodies)if(!b.sleep||b.still)b.sync()
 }
 // La pelota empuja lo que toca; su vuelo, ya calculado, no cambia.
 ball(a,b,dt){
  const d=t3.subVectors(b,a),l=d.length();if(l<1e-4||l>12)return null
  for(const o of this.bodies){
   if(o.hitT>0){o.hitT-=dt;continue}
   if(o.p.distanceToSquared(b)>(l+1.5)**2)continue
   const i=q1.copy(o.q).invert(),p=a.clone().sub(o.p).applyQuaternion(i),u=d.clone().applyQuaternion(i);let t0=0,t9=1
   for(const k of ['x','y','z']){const e=o.half[k]+.03,f=1/(u[k]||1e-9);let x=(-e-p[k])*f,y=(e-p[k])*f;if(x>y)[x,y]=[y,x];t0=Math.max(t0,x);t9=Math.min(t9,y)}
   if(t0>t9)continue
   const speed=l/dt;o.impulse(d.clone().multiplyScalar(.046*1.5/dt*Math.min(1,o.mass*.6)),a.clone().addScaledVector(d,t0));o.hitT=.4;return {o,speed}
  }
  return null
 }
}

// --- Ragdoll -------------------------------------------------------------
const K={hL:0,hR:1,kL:2,kR:3,aL:4,aR:5,sL:6,sR:7,eL:8,eR:9,wL:10,wR:11,hd:12,ch:13,tL:14,tR:15}
const LINK=[['hL','hR'],['sL','sR'],['hL','sL'],['hR','sR'],['hL','sR'],['hR','sL'],['ch','sL'],['ch','sR'],['ch','hL'],['ch','hR'],['hL','kL'],['hR','kR'],['kL','aL'],['kR','aR'],['sL','eL'],['sR','eR'],['eL','wL'],['eR','wR'],['hd','sL'],['hd','sR'],['hd','ch'],['aL','tL'],['aR','tR'],['kL','tL',.35],['kR','tR',.35]]
const RAD={hd:.105,ch:.11,hL:.1,hR:.1,kL:.06,kR:.06,aL:.075,aR:.075,sL:.07,sR:.07,eL:.045,eR:.045,wL:.04,wR:.04,tL:.03,tR:.03}
const frame=(x,y)=>{const Y=y.clone().normalize(),X=x.clone().addScaledVector(Y,-x.dot(Y)).normalize(),Z=V().crossVectors(X,Y);return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(X,Y,Z))}
const points=p=>{
 const o=[];const put=(k,v)=>o[K[k]]=v.clone();put('hL',p.hip[0]);put('hR',p.hip[1]);put('kL',p.knee[0]);put('kR',p.knee[1]);put('aL',p.ankle[0]);put('aR',p.ankle[1]);put('sL',p.sho[0]);put('sR',p.sho[1])
 put('eL',p.elb[0]);put('eR',p.elb[1]);put('wL',p.wri[0]);put('wR',p.wri[1]);put('hd',p.head)
 o[K.ch]=V().addVectors(p.sho[0],p.sho[1]).multiplyScalar(.5).add(V(0,-.16,.13).applyQuaternion(p.chest))
 for(const [i,k] of [[0,'tL'],[1,'tR']])o[K[k]]=p.ankle[i].clone().add(V(0,-.045,.15).applyQuaternion(p.foot[i]));return o
}
export class Ragdoll{
 constructor(pose,push=V(),spin=0){
  this.p=points(pose);const c=this.center(),top=2
  this.q=this.p.map(x=>{const h=(x.y-c.y+.9)/1.8,v=push.clone().multiplyScalar(h).add(V(x.z-c.z,0,c.x-x.x).multiplyScalar(spin));return x.clone().addScaledVector(v,-1/120)})
  this.links=LINK.map(([a,b,k=1])=>[K[a],K[b],this.p[K[a]].distanceTo(this.p[K[b]]),k]);this.headQ=pose.headQ.clone();this.rel=frame(V().subVectors(this.p[6],this.p[7]),this.up()).invert().multiply(pose.headQ)
  this.t=0;this.acc=0;this.mid=pose.hip.map((h,i)=>0);this.last=pose;void top
 }
 center(){return V().addVectors(this.p[0],this.p[1]).multiplyScalar(.5)}
 up(){return V().addVectors(this.p[6],this.p[7]).multiplyScalar(.5).sub(this.center())}
 step(h,target,strength){
  const {p,q}=this,H=st.api.height
  for(let i=0;i<p.length;i++){const x=p[i],v=t1.subVectors(x,q[i]).multiplyScalar(.9985);q[i].copy(x);x.add(v);x.y-=G*h*h}
  // Músculos: tiran hacia la postura deseada, relativa a la cadera y al torso.
  if(target&&strength>0){
   const c=this.center(),o=V().addVectors(target[0],target[1]).multiplyScalar(.5),r=frame(V().subVectors(p[0],p[1]),this.up()).multiply(frame(V().subVectors(target[0],target[1]),V().addVectors(target[6],target[7]).multiplyScalar(.5).sub(o)).invert())
   for(let i=2;i<p.length;i++){const g=t2.subVectors(target[i],o).applyQuaternion(r).add(c).sub(p[i]);p[i].addScaledVector(g,strength*h*(i>7&&i<12?9:5))}
  }
  for(let it=0;it<10;it++){
   for(const [a,b,l,k] of this.links){const d=t1.subVectors(p[b],p[a]),e=d.length()||1e-6;d.multiplyScalar((e-l)/e*.5*k);p[a].add(d);p[b].sub(d)}
   // Codos y rodillas no se doblan al revés.
   const f=t3.crossVectors(t1.subVectors(p[0],p[1]),t2.copy(this.up())).normalize()
   for(const [a,b,c,s] of [[0,2,4,1],[1,3,5,1],[6,8,10,-1],[7,9,11,-1]]){const m=t1.addVectors(p[a],p[c]).multiplyScalar(.5),d=t2.subVectors(p[b],m).dot(f)*s;if(d<.012){const k=(.012-d)*.5*s;p[b].addScaledVector(f,k);p[a].addScaledVector(f,-k*.5);p[c].addScaledVector(f,-k*.5)}}
   const hh=p[12].distanceTo(p[2]);void hh
   for(const k in RAD){const i=K[k],x=p[i],g=H(x.x,x.z)+RAD[k];if(x.y<g){const pen=g-x.y;x.y=g;const dx=x.x-q[i].x,dz=x.z-q[i].z,s=Math.hypot(dx,dz),m=Math.min(1,pen*3.5/(s+1e-6)+.04);x.x-=dx*m;x.z-=dz*m;if(q[i].y>x.y)q[i].y=x.y+(q[i].y-x.y)*.2}}
  }
 }
 update(dt,target,strength){
  this.t+=dt;this.acc=Math.min(this.acc+dt,.08);const g=target&&points(target)
  while(this.acc>=1/120){this.acc-=1/120;this.step(1/120,g,strength)}
  return this.pose()
 }
 pose(){
  const p=this.p.map(x=>x.clone()),o={},x=V().subVectors(p[0],p[1]),u=this.up(),sx=V().subVectors(p[6],p[7])
  o.hip=[p[0],p[1]];o.knee=[p[2],p[3]];o.ankle=[p[4],p[5]];o.sho=[p[6],p[7]];o.elb=[p[8],p[9]];o.wri=[p[10],p[11]]
  o.pelvis=frame(x,u);o.chest=frame(sx,u);o.headQ=frame(sx,V().subVectors(p[12],V().addVectors(p[6],p[7]).multiplyScalar(.5)).lerp(u.normalize().multiplyScalar(.2),.5)).multiply(this.rel);o.head=p[12]
  o.foot=[0,1].map(i=>{const z=V().subVectors(p[14+i],p[4+i]).add(V(0,.045,0)).normalize(),y=V().subVectors(p[2+i],p[4+i]),X=V().crossVectors(y,z).normalize();return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(X,V().crossVectors(z,X),z))})
  return this.last=o
 }
 energy(){let e=0;this.p.forEach((x,i)=>e+=x.distanceTo(this.q[i])*120);return e/this.p.length}
}
// Mezcla dos posturas y vuelve a cerrar piernas y brazos con cinemática inversa.
export function blend(a,b,k){
 if(k<=0)return a;if(k>=1)return b
 const o={smile:T.MathUtils.lerp(a.smile||0,b.smile||0,k)},v=n=>o[n]=a[n].map((x,i)=>x.clone().lerp(b[n][i],k)),q=n=>o[n]=a[n].clone().slerp(b[n],k)
 for(const n of ['hip','knee','ankle','sho','elb','wri'])v(n);for(const n of ['pelvis','chest','headQ'])q(n);o.head=a.head.clone().lerp(b.head,k);o.foot=a.foot.map((x,i)=>x.clone().slerp(b.foot[i],k))
 for(const i of [0,1]){
  const l=solve(o.hip[i],o.ankle[i],L.thigh,L.shin,t1.subVectors(o.knee[i],o.hip[i]).clone());o.knee[i]=l.mid;o.ankle[i]=l.end
  const r=solve(o.sho[i],o.wri[i],L.upper,L.fore,t1.subVectors(o.elb[i],o.sho[i]).clone());o.elb[i]=r.mid;o.wri[i]=r.end
 }
 const m=V().addVectors(o.sho[0],o.sho[1]).multiplyScalar(.5),n=o.head.clone().sub(m);o.head.copy(m).add(n.setLength(T.MathUtils.clamp(n.length(),.2,.26)));return o
}
void UP
