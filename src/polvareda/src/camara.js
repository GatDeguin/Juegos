import * as T from 'three'
import {clamp,mix,wrap,sstep} from './mate.js'
export const CAMS=['pov','persecucion','barro','helicoptero']
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),L=(c,o,k,dt)=>c+(o-c)*(1-Math.exp(-k*dt))
export class Camara{
  constructor(ter){this.t=ter;this.c=new T.PerspectiveCamera(75,16/9,.06,4000);this.c.matrixAutoUpdate=true;this.modo='pov';this.e={};this.est=false;this.cam=0;this.fovK=1;this.sac=0;this.sacV=0;this.pos=V();this.obj=V();this.up=V(0,1,0);this.nuevo=true}
  golpe(f){this.sacV+=f}
  poner(m){if(this.modo!==m){this.modo=m;this.nuevo=true}}
  paso(m,rig,dt,op={}){const c=this.c,e=this.e,n=this.nuevo;this.nuevo=false;const k=(q,o,v)=>e[q]=n||e[q]===undefined?o:L(e[q],o,v,dt),va=(q,o,v)=>e[q]=n||e[q]===undefined?o:e[q]+wrap(o-e[q])*(1-Math.exp(-v*dt))
    this.sacV+=(-this.sac*210-this.sacV*15)*dt;this.sac+=this.sacV*dt;const est=this.est,v=m.vel;let fov=74
    const asp=c.aspect,vert=asp<1.2
    if(this.modo==='pov'){
      // ojos del piloto: el horizonte se inclina menos que la moto y la vista busca la recepcion
      const gir=Math.abs(m.flipA||0)>.55&&m.aire,g=k('g',gir&&!est?1:0,gir?14:7),yo=m.yo*.42,ya=va('ya',m.yaw+yo+clamp(m.wy*.13,-.16,.16)*(m.aire?0:1),14)
      const pb=m.pit,rec=m.aire&&m.pred?clamp(-.10-Math.max(0,(m.y-this.t.alt(m.x,m.z)-1.4))*.030,-.42,0):0;const pit=va('pi',gir&&!est?pb-.20:clamp(pb*(m.aire?.42:.5),-.6,.6)-.215+rec,gir?26:m.aire?7:11);const ro=va('ro',(m.roll*.5+m.ro*.45)*(est?.35:1),10)
      const carga=k('carga',clamp((m.cf+m.cr-.18)*2.65+(m.pre||0)*.63),17)*(est?.28:1)
      const p=V(-.177+.071*carga,1.628-.043*carga,0),h=(m.hd??.66)+.34,q=rig.w.pv2||0,pv=h*q*.85;const R=new T.Matrix4().makeRotationY(-(m.yaw+m.yo)).multiply(new T.Matrix4().makeRotationZ(m.pit)).multiply(new T.Matrix4().makeTranslation(0,-h+pv,0)).multiply(new T.Matrix4().makeRotationX((m.roll+m.ro))).multiply(new T.Matrix4().makeTranslation(0,-pv,0));p.y+=(rig.rc.x.y-1.45)*.35-(m.cf+m.cr-.2)*.12*(m.aire?0:1);p.applyMatrix4(R);this.pos.set(m.x,m.y,m.z).add(p);if(!est)this.pos.y+=this.sac*.112
      const f=V(Math.cos(ya)*Math.cos(pit),Math.sin(pit),Math.sin(ya)*Math.cos(pit)),d=V(-Math.sin(ya),0,Math.cos(ya)),u=d.clone().cross(f);const cr=Math.cos(ro),sr=Math.sin(ro),U=u.clone().multiplyScalar(cr).addScaledVector(d,sr);c.position.copy(this.pos);const M=new T.Matrix4().makeBasis(f.clone().cross(U).normalize(),U,f.clone().negate());c.quaternion.setFromRotationMatrix(M);if(!est)c.rotateX(this.sac*.097-.024*carga)
      fov=vert?88:67+clamp(v/26)*7*(est?.3:1)}
    else if(this.modo==='persecucion'){const dir=v>2?Math.atan2(m.vz,m.vx):m.yaw,ya=va('cy',dir,m.aire?2.2:4.6),D=k('D',(vert?5.2:3.7)+v*.045+(m.aire?.9:0),3),H=k('H',1.72+(m.aire?.75:0),2.6);const y=k('yy',m.y,m.aire?9:13);const p=V(m.x-Math.cos(ya)*D-Math.sin(ya)*.0,y+H-.95,m.z-Math.sin(ya)*D);if(Math.abs(m.d)<this.t.p.w/2+2.4){const l=this.t.p.loc(p.x,p.z,this.lo||(this.lo={i:-1})),M_=this.t.p.w/2+.7,ex=Math.abs(l.d)-M_;if(ex>0&&ex<7){const e=this.t.p.en(l.s,Math.sign(l.d)*M_);p.x=e.x;p.z=e.z}}const g=this.t.alt(p.x,p.z)+.75;p.y=Math.max(p.y,g);if(n)this.pos.copy(p);else{this.pos.x=L(this.pos.x,p.x,26,dt);this.pos.y=L(this.pos.y,p.y,16,dt);this.pos.z=L(this.pos.z,p.z,26,dt)}
      c.position.copy(this.pos);c.up.set(0,1,0);c.lookAt(m.x+Math.cos(ya)*2.4,y+.12+(m.aire?-.35:0),m.z+Math.sin(ya)*2.4);if(!est){c.rotateZ(-clamp(m.roll,-.5,.5)*.12);c.rotateX(this.sac*.02)}fov=60+clamp(v/26)*9}
    else if(this.modo==='barro'){const ya=va('by',m.yaw,5),s=op.lado||1;const p=V(m.x+Math.cos(ya)*1.6-Math.sin(ya)*2.5*s,0,m.z+Math.sin(ya)*1.6+Math.cos(ya)*2.5*s);p.y=Math.max(this.t.alt(p.x,p.z)+.38,m.y-1.6);if(n)this.pos.copy(p);else this.pos.lerp(p,1-Math.exp(-18*dt));c.position.copy(this.pos);c.up.set(0,1,0);c.lookAt(m.x-Math.cos(ya)*.1,m.y+.05,m.z-Math.sin(ya)*.1);fov=58}
    else if(this.modo==='llegada'){const ya=va('ly',m.yaw,2.5),D=vert?7.5:6.2;const p=V(m.x+Math.cos(ya)*D-Math.sin(ya)*1.5,0,m.z+Math.sin(ya)*D+Math.cos(ya)*1.5);p.y=Math.max(this.t.alt(p.x,p.z)+.75,m.y-.45);if(n)this.pos.copy(p);else this.pos.lerp(p,1-Math.exp(-6*dt));c.position.copy(this.pos);c.up.set(0,1,0);const w=vert?0:-1.5;c.lookAt(m.x-Math.sin(ya)*w,m.y+(vert?-.5:.35),m.z+Math.cos(ya)*w);fov=vert?56:44}
    else if(this.modo==='helicoptero'){const ya=va('hy',Math.atan2(m.vz||.01,m.vx||1),1.1);const p=V(m.x-Math.cos(ya)*13,m.y+10.5,m.z-Math.sin(ya)*13);if(n)this.pos.copy(p);else this.pos.lerp(p,1-Math.exp(-3*dt));this.pos.y=Math.max(this.pos.y,this.t.alt(this.pos.x,this.pos.z)+4);c.position.copy(this.pos);c.up.set(0,1,0);c.lookAt(m.x+Math.cos(ya)*4,m.y,m.z+Math.sin(ya)*4);fov=52}
    const F=k('fov',fov*this.fovK,6);if(Math.abs(c.fov-F)>.01){c.fov=F;c.updateProjectionMatrix()}c.updateMatrixWorld()}
}
