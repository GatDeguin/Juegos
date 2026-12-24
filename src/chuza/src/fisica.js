// Física a 240 Hz. La bola rueda con fricción de Coulomb en el punto de contacto; los palos chocan en Rapier.
export const DT=1/240,LW=1.0541,GW=.235,HP=18.288,IN=.0254,G=9.81;
export const RB=.10795,RC=.0635;
export const LUGARES=(()=>{const s=12*IN,q=s*Math.sqrt(3)/2,o=[];for(let i=0;i<4;i++)for(let j=0;j<=i;j++)o.push([(j-i/2)*s,HP+i*q]);return o})();
export const BOLAS={
  caucho:{n:'Caucho',agarre:.42,k:.40,m:6.4,d:'Va derecho. Para rematar palos sueltos.'},
  granate:{n:'Granate',agarre:.78,k:.36,m:6.4,d:'Uretano. Dobla temprano y parejo.'},
  corrientes:{n:'Corrientes',agarre:1.0,k:.335,m:6.8,d:'Reactiva. Patina largo, engancha tarde y entra fuerte.'},
  marea:{n:'Marea',agarre:1.14,k:.325,m:6.8,d:'Reactiva de garra. Para pistas con mucho aceite.'},
  jade:{n:'Jade',agarre:.92,k:.35,m:6.1,d:'Equilibrada. La que perdona.'},
  chica:{n:'Chica',agarre:.6,k:.4,m:1.6,d:'Sin agujeros. Entra en la palma.'}};
export const NT=39,NF=60;
export class Aceite{
  constructor(tipo='social'){this.g=new Float32Array(NT*NF);this.tipo=tipo;this.pintar()}
  pintar(){const t=this.tipo,L=t==='deporte'?39:t==='salina'?33:40;for(let f=0;f<NF;f++)for(let b=0;b<NT;b++){const d=Math.abs(b-19)/19;let w=t==='deporte'?1-.22*d:1-Math.min(1,Math.max(0,(d-.52)/.34))*.88;let l=f<L-8?1:Math.max(0,1-(f-(L-8))/9);if(t==='salina')w*=.82;this.g[f*NT+b]=w*l}this.version=(this.version||0)+1}
  en(x,y){const b=(x+LW/2)/LW*NT-.5,f=y/.3048-.5,b0=Math.floor(b),f0=Math.floor(f),u=b-b0,v=f-f0,c=(i,j)=>i<0||i>=NT||j>=NF?0:this.g[Math.max(0,j)*NT+i];return (c(b0,f0)*(1-u)+c(b0+1,f0)*u)*(1-v)+(c(b0,f0+1)*(1-u)+c(b0+1,f0+1)*u)*v}
  gastar(tr,fz=1){let lleva=0;const vis=new Set;for(const [x,y] of tr){const b=Math.floor((x+LW/2)/LW*NT),f=Math.floor(y/.3048);if(b<0||b>=NT||f<0||f>=NF)continue;const k=f*NT+b;if(vis.has(k))continue;vis.add(k);for(let q=-1;q<=1;q++){const i=b+q;if(i<0||i>=NT)continue;const j=f*NT+i,w=(q?.45:1)*fz;if(this.g[j]>.15){const s=this.g[j]*.017*w;this.g[j]-=s;lleva+=s}else if(lleva>0){const s=Math.min(lleva,0.012*w);this.g[j]+=s;lleva-=s}}}this.version++}
}
// Estado del tiro: velocidad, ángulo (grados, + a la derecha), rpm y rotación de eje (grados, + gancho a la izquierda)
export function lanzar({x=0,v=8,ang=0,rpm=200,eje=30,z=.13,vz=0,bola='corrientes',chico=false,y=.05}){const R=chico?RC:RB,a=ang*Math.PI/180,e=eje*Math.PI/180,w=rpm*2*Math.PI/60;
  return {x,y,z:Math.max(R,z),vx:v*Math.sin(a),vy:v*Math.cos(a),vz,wx:-w*Math.cos(e),wy:-w*Math.sin(e),wz:0,R,b:chico?BOLAS.chica:BOLAS[bola],canaleta:0,t:0,golpe:0,fase:'aire',viento:0}}
export function pasoBola(s,ac){const {R,b}=s,g=G*DT;s.golpe=0;s.t+=DT;
  if(s.canaleta){const c=s.canaleta*(LW/2+GW/2),zt=R-.088;s.vx+=(-(s.x-c)*130-s.vx*9)*DT;s.vz-=g;s.x+=s.vx*DT;s.y+=s.vy*DT;s.z+=s.vz*DT;if(s.z<zt){if(s.vz<-.3)s.golpe=-s.vz;s.z=zt;s.vz=s.vz<-.3?-s.vz*.2:0}s.vy-=Math.min(.35*DT,s.vy);s.wx=-s.vy/R;s.wy=s.vx/R;s.fase='canaleta';s.desl=0;return s}
  s.vz-=g;s.z+=s.vz*DT;let toca=false;if(s.z<=R){if(s.vz<-.25){s.golpe=-s.vz;s.vz*=-.22}else s.vz=0;s.z=R;toca=true}
  if(s.viento)s.vx+=s.viento*DT*(R<.08?2.2:1)*.5;
  if(toca){const sx=s.vx-s.wy*R,sy=s.vy+s.wx*R,L=Math.hypot(sx,sy),oil=ac?ac.en(s.x,s.y):0,mu=(.036*oil+(1-oil)*.205*b.agarre)*(oil>.02?1:1);s.aceite=oil;s.desl=L;s.mu=mu;
    if(L>.02){let a=mu*G;const lim=L/DT/(1+1/b.k);if(a>lim)a=lim;const ax=-a*sx/L,ay=-a*sy/L;s.vx+=ax*DT;s.vy+=ay*DT;s.wx+=ay/(b.k*R)*DT;s.wy-=ax/(b.k*R)*DT;s.fase=oil>.35?'patina':'engancha'}
    else{s.fase='rueda';s.vy-=.06*DT}}
  s.wz*=1-.5*DT;s.x+=s.vx*DT;s.y+=s.vy*DT;
  if(Math.abs(s.x)>LW/2&&s.y<17.9){s.canaleta=Math.sign(s.x)}
  return s}
export function trayectoria(t,ac,cada=6){const s=lanzar(t),P=[];let i=0;while(s.y<17.9&&s.t<9){pasoBola(s,ac);if(i++%cada===0)P.push([s.x,s.y,s.fase])}return {fin:s,puntos:P,entrada:Math.atan2(-s.vx,s.vy)*180/Math.PI,x:s.x,canaleta:!!s.canaleta}}
const perfil=(()=>{const h=[0,.4,.75,2.25,3.375,4.5,5.875,7.25,8.625,9.375,10,10.875,11.75,12.625,13.5],d=[2.0,2.25,2.828,3.906,4.51,4.766,4.563,3.703,2.472,1.965,1.797,1.87,2.094,2.406,2.547];
  return z=>{const q=z/IN;if(q>=13.5)return Math.sqrt(Math.max(0,1-((q-13.5)/1.5)**2))*1.273*IN;let i=0;while(i<h.length-2&&q>h[i+1])i++;const m=k=>{if(k===0||k===h.length-1)return k?(d[k]-d[k-1])/(h[k]-h[k-1]):(d[1]-d[0])/(h[1]-h[0]);const a=(d[k]-d[k-1])/(h[k]-h[k-1]),b=(d[k+1]-d[k])/(h[k+1]-h[k]);return a*b<=0?0:2*a*b/(a+b)},t=(q-h[i])/(h[i+1]-h[i]),H=h[i+1]-h[i],t2=t*t,t3=t2*t;return ((2*t3-3*t2+1)*d[i]+(t3-2*t2+t)*H*m(i)+(-2*t3+3*t2)*d[i+1]+(t3-t2)*H*m(i+1))/2*IN}})();
export const radioPalo=(z,chico)=>chico?perfil(z/.63)*.868:perfil(z);
export const ALTO=c=>c?.381*.63:.381;
export class Mesa{ // los diez palos
  constructor(RAPIER,chico=false){this.RA=RAPIER;this.chico=chico;this.nuevo()}
  nuevo(){const R=this.RA,w=this.w=new R.World({x:0,y:0,z:-G});w.timestep=DT;w.integrationParameters.numSolverIterations=8;
    const f=(hx,hy,hz,x,y,z,fr,re)=>{const c=w.createCollider(R.ColliderDesc.cuboid(hx,hy,hz).setTranslation(x,y,z).setFriction(fr).setRestitution(re));return c};
    this.piso=f(LW/2,1.6,.1,0,17.65,-.1,.32,.16);this.piso.setRestitutionCombineRule(R.CoefficientCombineRule.Min);for(const q of[-1,1]){this[q<0?'pl':'pr']=f(.02,1.6,.7,q*(LW/2+GW+.02),18.65,.35,.25,.55);f(GW/2,1.6,.1,q*(LW/2+GW/2),17.65,-.19,.3,.3)}
    f(1,.8,.05,0,20.0,-.40,.6,.1);this.telon=f(1,.05,.8,0,20.05,.3,.9,.03);f(1,.6,.02,0,18.6,1.6,.2,.2);
    this.p=[];this.contactos=[];this.eq=new R.EventQueue(true);this.b=null;this.t=0}
  armar(faltan=[],pos){for(const p of this.p)if(p)this.w.removeRigidBody(p);this.p=[];const R=this.RA,ch=this.chico,H=ALTO(ch);
    for(let i=0;i<10;i++){if(faltan.includes(i)){this.p.push(null);continue}const [x,y]=pos?.[i]||LUGARES[i],b=this.w.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x,y,.0004).setLinearDamping(.05).setAngularDamping(.12).setCcdEnabled(true).setCanSleep(true));
      const cortes=[.0015,.02,.055,.098,.140,.172,.205,.232,.254,.278,.305,.333,.355,.372,.3805].map(z=>z*H/.381),tr=[[0,6],[5,9],[8,14]];
      {const e=(ch?.0165:.0190);this.w.createCollider(R.ColliderDesc.cuboid(e,e,.005).setTranslation(0,0,.005).setDensity(600).setFriction(.30).setRestitution(.1),b)}
      for(const [a,c] of tr){const v=[];for(let j=a;j<=c;j++)for(let k=0;k<14;k++){const an=(k+.5*(j&1))*Math.PI/7,r=Math.max(.002,radioPalo(cortes[j],ch));v.push(r*Math.cos(an),r*Math.sin(an),cortes[j])}
        const cd=R.ColliderDesc.convexHull(new Float32Array(v)).setDensity(ch?(a?560:600):(a?610:690)).setFriction(.26).setRestitution(.63).setActiveEvents(R.ActiveEvents.COLLISION_EVENTS);this.w.createCollider(cd,b).__p=i}
      this.p.push(b)}
    this.hm=new Map;for(let i=0;i<10;i++)if(this.p[i])for(let k=0;k<this.p[i].numColliders();k++)this.hm.set(this.p[i].collider(k).handle,i);for(let i=0;i<120;i++)this.w.step(this.eq);this.eq.clear();this.t=0}
  bola(s){const R=this.RA,b=this.b=this.w.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(s.x,s.y,s.z).setLinvel(s.vx,s.vy,s.vz).setAngvel({x:s.wx,y:s.wy,z:s.wz}).setCcdEnabled(true));
    const V=4/3*Math.PI*s.R**3;const c=this.w.createCollider(R.ColliderDesc.ball(s.R).setDensity(s.b.m/V).setFriction(.10).setRestitution(.62).setActiveEvents(R.ActiveEvents.COLLISION_EVENTS),b);this.hb=c.handle}
  quitarBola(){if(this.b){this.w.removeRigidBody(this.b);this.b=null;this.hb=-1}}
  paso(){const v0=this.p.map(b=>{if(!b)return null;const v=b.linvel();return [v.x,v.y,v.z]}),bv=this.b?.linvel();this.w.step(this.eq);this.t+=DT;this.contactos.length=0;
    this.eq.drainCollisionEvents((a,c,on)=>{if(!on)return;const i=this.hm.get(a),j=this.hm.get(c),ba=a===this.hb||c===this.hb;const vel=k=>v0[k]||[0,0,0];let d,x,tipo;
      if(ba){const k=i??j;if(k==null)return;const v=vel(k);d=Math.hypot(v[0]-(bv?.x||0),v[1]-(bv?.y||0),v[2]-(bv?.z||0));tipo='bola';x=this.p[k].translation()}
      else if(i!=null&&j!=null){if(i===j)return;const p=vel(i),q=vel(j);d=Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2]);tipo='palo';x=this.p[i].translation()}
      else{const k=i??j;if(k==null)return;const v=vel(k);d=Math.hypot(...v);tipo='madera';x=this.p[k].translation()}
      if(d>.35)this.contactos.push({tipo,f:d,x:x.x,y:x.y})})}
  // caído: inclinado, fuera de la mesa o apoyado
  parado(i){const b=this.p[i];if(!b)return false;const t=b.translation(),q=b.rotation(),uz=1-2*(q.x*q.x+q.y*q.y);return uz>.93&&t.z>-.012&&Math.abs(t.x)<LW/2+.02&&t.y<19.3}
  enPie(){return this.p.map((_,i)=>i).filter(i=>this.parado(i))}
  quietos(){for(const b of this.p)if(b&&!b.isSleeping()){const t=b.translation();if(t.z<-.05)continue;const v=b.linvel(),w=b.angvel();if(Math.hypot(v.x,v.y,v.z)>.02||Math.hypot(w.x,w.y,w.z)>.12)return false}return true}
  tambalean(){return this.p.map((b,i)=>{if(!b||!this.parado(i))return 0;const w=b.angvel();return Math.hypot(w.x,w.y)}).reduce((a,b)=>Math.max(a,b),0)}
  poses(out){for(let i=0;i<10;i++){const b=this.p[i];if(b){const t=b.translation(),q=b.rotation();out.set([t.x,t.y,t.z,q.x,q.y,q.z,q.w],i*7)}else out[i*7+2]=-9}return out}
  limpiar(){const pos=[];const f=[];for(let i=0;i<10;i++){if(this.parado(i)){const t=this.p[i].translation();pos[i]=[t.x,t.y]}else f.push(i)}this.quitarBola();this.armar(f,pos);return f}
}
// Tiro completo sin dibujar (rivales y pruebas)
export function simular(mesa,t,ac){const s=lanzar({...t,chico:mesa.chico});let en=false,n=0;while(n++<240*14){if(!en){pasoBola(s,ac);if(s.y>=17.75){if(s.canaleta)break;mesa.bola(s);en=true}}else{mesa.paso();if(mesa.t>1.4&&mesa.quietos()||mesa.t>7)break}}
  const p=mesa.enPie();return {pie:p,x:s.x,canaleta:!!s.canaleta,ang:Math.atan2(-s.vx,s.vy)*180/Math.PI}}
