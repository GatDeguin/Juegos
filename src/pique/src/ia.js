// Rival: percibe con demora, duda, se compromete con el peso y recuerda lo que ya le hiciste.
import {V,add,sub,mul,nrm,len,dxy,mix,clamp,smooth,rng} from './util.js'
import {arco,ALTO} from './pelota.js'
export const RIVALES={r23:{n:'Dante',num:23,lema:'Marca encima. Si te quedás quieto, te la saca.',gap:1.22,salto:.62,muerde:.42,robo:.28,vel:3.35,mano:.42,alto:1.96},r15:{n:'Iván',num:15,lema:'Espera el tiro para taparlo. Se come los amagues.',gap:1.55,salto:.92,muerde:.72,robo:.06,vel:3.0,mano:.46,alto:2.03},r8:{n:'Nico',num:8,lema:'Va siempre a la pelota. Cambiá de mano cuando se tira.',gap:1.30,salto:.45,muerde:.34,robo:.75,vel:3.65,mano:.40,alto:1.86}}
const NIV=[{rx:.36,k:.80,pun:.55,pr:1.25},{rx:.27,k:.95,pun:1,pr:.85},{rx:.15,k:1.12,pun:1.5,pr:.42}]
export class IA{
 constructor(j,pj,clave,nivel=1){this.j=j;this.pj=pj;this.P=RIVALES[clave];this.N=NIV[nivel];this.r=rng(globalThis.PIQUE?.semIA?.()??Date.now()&65535);this.mem={L:0,R:0,am:0,tiros:0};this.cola=[];this.t=0;this.nueva()}
 nueva(){this.rob=0;this.cola=[];this.sal=0;this.plan=null;this.tp=0;this.busca=0;this.visto=null;this.cs=0;this.vioArma=0;this.comp=0}
 // lo que ve ahora llega a la decisión unas décimas después
 ve(tipo,d={}){this.cola.push({t:this.t+this.N.rx*(.8+.45*this.r()),tipo,...d})}
 percibe(h,otro){this.t+=h;const p=otro.a.pos,v=otro.a.vel;(this.hist||(this.hist=[])).push([this.t,p[0],p[1],v[0],v[1]]);while(this.hist.length>90)this.hist.shift();const lag=this.N.rx*.62;let q=this.hist[0];for(const x of this.hist)if(x[0]<=this.t-lag)q=x;else break;return q}
 defiende(h,otro,bola){const j=this.j,a=j.a,q=this.percibe(h,otro),P=this.P,N=this.N;j.guardia=1;j.vmax=P.vel*N.k;j.ac=11*N.k;
  for(const e of this.cola.splice(0)){if(e.t>this.t){this.cola.push(e);continue}
   if(e.tipo=='cruce'){const rep=this.mem[e.a],esp=clamp(rep*.22,0,.6),lat=this.lat(otro);let p=(.40+.16*Math.min(1,len(otro.a.vel)/3))*(1-esp)*(1.15-.3*N.k);if(dxy(a.pos,otro.a.pos)>2)p=.03;this.mem[e.a]=Math.min(4,rep+1);this.mem[e.a=='L'?'R':'L']=Math.max(0,this.mem[e.a=='L'?'R':'L']-.7);if(this.r()<p){j.quiebre=mix(.55,.95,this.r());const s=e.a=='L'?-1:1;const yw=otro.a.yaw;j.ladoQ=(Math.cos(a.yaw-yw)<0?-1:1)*(e.a=='L'?-1:1)*1;j.ev('quiebra',{q:j.q,t:j.quiebre})}}
   else if(e.tipo=='arma'){const d=dxy(a.pos,otro.a.pos),am=clamp(this.mem.am*.2,0,.55);if(d<2.1&&this.r()<P.salto*(1-am)*(otro.est=='tiro'||otro.est=='amague'?1:.3)){this.vaTapar=1;j.guardia=1}else if(d<2.4)j.obj=1;this.arr=this.t+.9}
   else if(e.tipo=='amague')this.mem.am=Math.min(4,this.mem.am+1)}
  this.mem.am=Math.max(0,this.mem.am-h*.02);
  // lugar entre la pelota y el aro
  let px=q[1]+q[3]*.16,py=q[2]+q[4]*.16;const d=Math.hypot(px,py)||1,u=[-px/d,-py/d];let g=P.gap;if(d>7.4)g+=.5;if(d<2.6)g=.86;if(otro.est=='tiro'||otro.est=='amague'||this.arr>this.t)g=.92;const tx=px+u[0]*g,ty=py+u[1]*g;let ex=tx-a.pos[0],ey=ty-a.pos[1];const e=Math.hypot(ex,ey),f=clamp(e*3.4,0,1);if(e>.05)j.mueve(ex/e*f,ey/e*f,h,e>.9);else j.mueve(0,0,h);const yo=Math.atan2(otro.a.pos[0]-a.pos[0],-(otro.a.pos[1]-a.pos[1]));j.gira(yo,h,9);
  const cerca=dxy(a.pos,otro.a.pos);j.arriba+=((this.arr>this.t&&cerca<2.4?1:0)-j.arriba)*(1-Math.exp(-h*12));if(this.vaTapar){this.vaTapar+=h;if(this.vaTapar>1.06||a.z>0){this.vaTapar=0;this.arr=this.t+.75}else if(this.vaTapar>1.03){j.salta(2.55);this.arr=this.t+.8;this.vaTapar=0}}
  const b=bola.p,e2=otro.a.r.eyes();const m=sub(b[2]>1.4||otro.est!='dribla'?b:[otro.a.pos[0],otro.a.pos[1],1.15],a.r.eyes());j.mira=nrm(m)
  // robo
  this.cs-=h;if(otro.est=='dribla'&&otro.tiene&&this.cs<0&&cerca<1.5&&j.quiebre<=0){const ex_=1-clamp(len(otro.a.vel)/2.4);if(this.r()<h*P.robo*(.35+1.4*ex_)*N.k){this.cs=1.5;j.robando=.30;j.manoR=this.r()<.5?'L':'R';j.objR=b.slice();this.rob=.13}}
  if(this.rob>0){this.rob-=h;j.objR=b.slice();if(this.rob<=0){const ok=!otro.cr&&dxy(a.pos,b)<1.1&&otro.est=='dribla'&&this.r()<.30+.35*P.robo-.12*clamp(len(otro.a.vel)/2);if(ok){const n=nrm([b[0]-otro.a.pos[0],b[1]-otro.a.pos[1],0]);otro.pierde([n[1]*2.4-n[0]*.4,-n[0]*2.4-n[1]*.4,1.7]);j.ev('robo',{q:j.q})}else{j.quiebre=.42;j.ladoQ=j.manoR=='L'?1:-1;j.ev('fallaRobo',{q:j.q})}}}}
 lat(o){const y=o.a.yaw;return o.a.vel[0]*Math.cos(y)+o.a.vel[1]*Math.sin(y)}
 // Tras recuperar debajo de la red, salí por el lado libre. Si la marca
 // sigue, la próxima lectura puede volver a ser una penetración.
 reboteOfensivo(){
  this.plan=null;this.tp=0
  const [x,y]=this.j.a.pos
  if(Math.hypot(x,y)>2.5)return
  const lado=y-this.pj.a.pos[1]
  const s=Math.abs(lado)>.35?Math.sign(lado):this.r()<.5?-1:1
  this.plan={k:'abre',x:-mix(2.6,3.5,this.r()),y:s*mix(.9,1.9,this.r())}
  this.tp=1.85
 }
 ataca(h,otro,bola,reloj){this.t+=h;const j=this.j,a=j.a,P=this.P,N=this.N,p=a.pos,D=Math.max(1e-6,Math.hypot(p[0],p[1])),u=[-p[0]/D,-p[1]/D],w=[-u[1],u[0]],op=otro.a.pos;j.guardia=0;j.arriba=0;j.vmax=P.vel*N.k*.98;j.ac=12;j.mira=nrm(sub(D<7&&this.plan?.k=='tiro'?[0,0,3.05]:[op[0],op[1],1.4],a.r.eyes()));
  const yaw=Math.atan2(u[0],-u[1]);j.gira(yaw,h,8);if(j.est!='dribla'){if(j.est=='tiro'){j.mueve(0,0,h);if(this.amaga&&j.t>.26){j.amaga();this.amaga=0;this.plan=null;this.tp=.1}else if(!this.amaga&&j.t>=this.sue)j.suelta()}else j.mueve(0,0,h);return}
  if(j.tr<.42){j.mueve(0,0,h);return}
  this.tp-=h;const rel=[op[0]-p[0],op[1]-p[1]],fr=rel[0]*u[0]+rel[1]*u[1],la=rel[0]*w[0]+rel[1]*w[1],dist=Math.hypot(...rel),abierto=dist>1.75||fr<.15||(Math.abs(la)>.95);
  if(this.plan?.k=='abre'){
   const dx=this.plan.x-p[0],dy=this.plan.y-p[1]
   if(reloj>1.8&&this.tp>0&&Math.hypot(dx,dy)>.32){
    j.mueve(dx,dy,h);return
   }
   this.plan=null
  }
  if(!this.plan||this.tp<=0){const r=this.r();if(D<2.1&&(fr<.35||Math.abs(la)>.55))this.plan={k:'aro'};else if((abierto&&D<7.3&&D>2&&r<.75)||reloj<2.6)this.plan={k:'tiro'};else if(D<7.2&&D>2.6&&r<.14)this.plan={k:'amague'};else{let s=la>0?-1:1;if(this.r()<.3)s=-s;this.plan={k:'ataca',s,f:mix(.4,1,this.r())}}this.tp=mix(.45,1.05,this.r());if(this.plan.k=='ataca'&&((this.plan.s>0)!=(j.m=='L'))&&dist<1.7&&this.r()<.72)j.cruza()}
  const q=this.plan;if(q.k=='tiro'||q.k=='amague'){j.mueve(0,0,h);if(len(a.vel)<1.3){this.amaga=q.k=='amague';this.sue=.56+this.r.g()*.035;j.arma();this.plan=null;this.tp=.6}}
  else if(q.k=='aro'){j.mueve(u[0],u[1],h,1);if(D<2.25)j.arma()}
  else{let sx=q.s*(fr>.1&&dist<1.7?1:.35),f=q.f;if(fr<.2||Math.abs(la)>.8)f=1;j.mueve(u[0]*f+w[0]*sx,u[1]*f+w[1]*sx,h,f>.95);if(D<2.3&&(fr<.45||Math.abs(la)>.5))j.arma();if(D<1.2)j.arma()}
  // no se va de la cancha
  if(p[1]>6.9)this.plan={k:'ataca',s:w[1]>0?-1:1,f:.6};if(p[1]<-6.9)this.plan={k:'ataca',s:w[1]>0?1:-1,f:.6}}
 // puntería propia de la máquina
 error(c,D){const N=this.N,g=()=>this.r.g(),b=mix(.026,.011,this.P.mano*N.pun*1.6)*(.75+D*.055);return{pot:g()*(b+.028*c*N.pr),dir:g()*(b*.62+.022*c*N.pr),e:0,c,tipo:'tiro'}}
 suelto(h,bola){const j=this.j,a=j.a;this.t+=h;j.guardia=0;const b=bola.p,v=bola.v;let t=0;if(b[2]>1.2)t=clamp((v[2]+Math.sqrt(Math.max(0,v[2]*v[2]+19.6*(b[2]-1.1))))/9.81,0,1.4);const x=b[0]+v[0]*t*.8,y=b[1]+v[1]*t*.8,ex=x-a.pos[0],ey=y-a.pos[1],e=Math.hypot(ex,ey);j.vmax=this.P.vel*this.N.k;if(this.t>(this.busca||0))e>.15?j.mueve(ex/e*clamp(e*3),ey/e*clamp(e*3),h,1):j.mueve(0,0,h);else j.mueve(0,0,h);j.gira(Math.atan2(b[0]-a.pos[0],-(b[1]-a.pos[1])),h,8);j.mira=nrm(sub(b,a.r.eyes()));const c=dxy(a.pos,b);j.arriba+=((c<1.4&&b[2]>1.7?1:0)-j.arriba)*(1-Math.exp(-h*10));if(c<.9&&b[2]>2.3&&b[2]<3.0&&v[2]<0&&a.z<=0&&this.r()<h*9)j.salta(2.6)}
}
