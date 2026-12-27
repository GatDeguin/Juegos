// Un jugador en cancha: maneja la pelota, tira, vuelca, defiende. Lo usan la persona y la máquina.
import {V,add,sub,mul,mad,nrm,len,dxy,lerp,mix,clamp,smooth,mm,rot,cross,dot} from './util.js'
import {DEDOS} from './rig.js'
import {tiro,arco,R,ALTO,ARO,TUBO} from './pelota.js'
const FONDO=.035 // Apuntar apenas pasado el centro del aro.
// Una bandeja corta tiene que elevarse antes de cruzar el hierro.
// La parábola ideal da una pendiente mínima para salvar el borde
// delantero. El lanzamiento conserva su error, giro y colisiones.
export function arcoBandeja(p){
 const D=Math.hypot(p[0],p[1]),x=D-ARO-R*.6
 const base=Math.max(arco(p),1.08)
 if(x<=0)return base
 const u=x/(D+FONDO)
 const pendiente=((ALTO-p[2])*(1-u*u)+R+TUBO)/(x*(1-u))
 return Math.max(base,Math.min(1.34,Math.atan(pendiente)))
}
export const T_IDEAL=.56,G=9.81
export class Jugador{
 constructor(actor,bola,ev,quien){this.a=actor;this.b=bola;this.ev=ev;this.q=quien;this.m='R';this.est='libre';this.t=0;this.ph=0;this.tiene=false;this.cr=null;this.guardia=0;this.arriba=0;this.quiebre=0;this.lado=0;this.vmax=3.3;this.ac=13;this.dir=0;this.enfria=0;this.palmaV={L:V(),R:V()};this.palma={};this.color=1;actor.alPisar=(s,sp,p)=>ev('pisa',{p:[p[0],p[1],0],v:sp,q:quien})}
 get k(){return this.m=='R'?-1:1} get o(){return this.m=='R'?'L':'R'}
 pon(x,y,yaw){this.a.reset([x,y],yaw);this.a.mira.set([Math.sin(yaw),-Math.cos(yaw),0]);this.robando=0;this.a.t=0;this.est='libre';this.t=0;this.cr=null;this.arriba=0;this.quiebre=0;this.perfil=this.met=this.sj=this.colg=0;this.tiene=false;this.agarra_=0;this.a.listo=false;this.a.obj={hip:.95,lean:.08,side:0,twist:0}}
 toma(){this.tiene=true;this.b.libre=false;this.b.v=V();this.est='dribla';this.ph=.85;this.cr=null;this.desdeW=null;this.t=0;this.mz=1;this.desde=this.b.p.slice();this.tr=0}
 // acciones
 cruza(){if(this.est!='dribla'||this.cr||this.tr<.12)return false;this.cr={t:0,p0:this.loc(this.b.p),pre:.18};this.m=this.o;this.ev('cruce',{q:this.q,a:this.m});return true}
 arma(cam=false){if(this.est!='dribla'||!this.tiene)return false;const p=this.a.pos,d=Math.hypot(p[0],p[1]),u=d>.01?[-p[0]/d,-p[1]/d]:[Math.sin(this.a.yaw),-Math.cos(this.a.yaw)],va=this.a.vel[0]*u[0]+this.a.vel[1]*u[1];this.cam=cam;this.desde=this.loc(this.b.p);this.t=0;this.cr=null;this.pedido=null;this.p0=p.slice();this.v0=this.a.vel.slice();
  if(d<2.35&&d>.5&&va>1.5&&this.vuelca!==false){this.est='volcada';const e=d>1.7?.50:.44;this.dur=e;this.meta=[-u[0]*.72,-u[1]*.72*1];if(this.meta[0]>-.12)this.meta[0]=-.35;this.ev('vuelca',{q:this.q})}else if(d<1.9){this.est='bandeja';this.dur=.42;// Dejar espacio para el brazo por fuera de la red, también bajo el aro.
   this.meta=[-u[0]*1.02,-u[1]*1.02]}else{this.est='tiro';this.ev('arma',{q:this.q})}return true}
 suelta(){if(this.est=='tiro'&&!this.pedido&&!this.cam)this.pedido=this.t}
 sueltaCam(e){if(this.est=='tiro'&&this.cam){this.gesto=e;this.pedido=this.t;this.tcam=this.t}}
 amaga(){if(this.est=='tiro'){this.est='amague';this.ta=this.t;this.t=0;this.zA=this.loc(this.b.p);this.ev('amague',{q:this.q})}}
 loc(p){const a=this.a,Y=rot([0,0,1],-a.yaw);const d=sub(p,[a.pos[0],a.pos[1],0]);return[Y[0]*d[0]+Y[1]*d[1],Y[3]*d[0]+Y[4]*d[1],d[2]]}
 salta(v=2.7){if(this.a.z<=.001&&this.est!='volcada'){this.a.vz=v;this.a.z=.002;this.ev('salta',{q:this.q})}}
 mueve(dx,dy,h,corre){const a=this.a;let mx=this.vmax*(corre?1.36:1)*(this.tiene?.93:1),ac=this.ac;if(this.est=='tiro'||this.est=='amague'){mx*=.12;ac*=.8}if(this.est=='sigue')mx*=.4;if(this.quiebre>0){ac*=.22;mx*=.35}if(this.guardia)mx*=.94;if(a.z>.01)ac=0;if(this.est=='volcada'||this.est=='bandeja'||this.colg>0)return;const l=Math.hypot(dx,dy),q=l>1?1/l:1,tx=dx*q*mx,ty=dy*q*mx;const ex=tx-a.vel[0],ey=ty-a.vel[1],e=Math.hypot(ex,ey),m=Math.min(e,ac*h*(l<.05?1.25:1));if(e>1e-5){if(e>2.6&&m>.05&&Math.random()<h*7)this.ev('chilla',{p:a.pos,f:e/4});a.vel[0]+=ex/e*m;a.vel[1]+=ey/e*m}a.pos[0]+=a.vel[0]*h;a.pos[1]+=a.vel[1]*h}
 gira(y,h,v=10){const a=this.a;let d=y-a.yaw;d=Math.atan2(Math.sin(d),Math.cos(d));a.yaw+=d*(1-Math.exp(-h*v))}
 fisica(h){const a=this.a;if(this.colg>0){this.colg-=h;a.z=mix(a.z,this.zc,1-Math.exp(-h*14));a.vz=0;if(this.colg<=0)a.vz=-.4;return}if(this.est=='volcada'&&this.t<this.dur)return;if(a.z>0||a.vz>0){a.vz-=G*h;a.z+=a.vz*h;if(a.z<=0){a.z=0;const v=-a.vz;a.vz=0;a.hip.v-=v*.22;this.ev('cae',{p:a.pos,f:v,q:this.q});a.vel[0]*=.5;a.vel[1]*=.5}}}
 // devuelve la salida calculada: error explicable + azar por marca
 lanza(p,o){const D=Math.max(.001,Math.hypot(p[0],p[1])),obj=[0,0,ALTO],u=[-p[0]/D,-p[1]/D];obj[0]=u[0]*FONDO;obj[1]=u[1]*FONDO;const s=tiro(p,obj,o.ang??arco(p),2.8),k=1+o.pot,c=Math.cos(o.dir),n=Math.sin(o.dir);this.b.suelta(p,[(s.v[0]*c-s.v[1]*n)*k,(s.v[0]*n+s.v[1]*c)*k,s.v[2]*k],s.w,this.q);this.tiene=false;this.ult={...o,D,ang:s.th*57.2958,p:p.slice(),tres:D>6.70};this.ev('tiro',{q:this.q,...this.ult})}
 pierde(v){this.tiene=false;this.b.suelta(this.b.p,v,[0,0,0],this.q);this.b.desvio=true;this.cr=null;this.est='libre'}
 // Planificar la posición antes del contacto. La animación no vuelve a
 // colocar al pívot después de separar los dos cuerpos.
 entrada(h){
  if(this.est!=='bandeja'&&(this.est!=='volcada'||this.met))return
  const t=clamp((this.t+h)/this.dur),u=this.est==='bandeja'?smooth(0,1,t):t
  for(let i=0;i<2;i++)this.a.pos[i]=mix(this.p0[i],this.meta[i],u)
 }
 // ---- pose de cada estado
 anima(h){const a=this.a,b=this.b,O=a.obj,k=this.k,s=this.m,o=this.o;this.t+=h;this.tr=(this.tr||0)+h;this.quiebre=Math.max(0,this.quiebre-h);const sp=Math.hypot(a.vel[0],a.vel[1]),ey=a.r.H-.115;O.side=0;O.twist=0;a.abre=.17;a.recoge=0;a.pivote=0;const D=v=>a.d(v),W=v=>{const p=a.w(v);p[2]+=a.z;return p};
  const guard=()=>a.mano(o,W([-k*(.30+.04*Math.sin(this.ph*6.283)),-.59,1.21+.06*Math.sin(this.ph*6.283)]),D([-k*.9,.1,-.5]),D([k*.55,-.75,.30]),D([k*.1,-.5,-.8]),DEDOS.garra,6);
  if(this.quiebre>0){const q=this.ladoQ||1;O.side=-q*.22;O.lean=.34;O.hip=.76;O.twist=-q*.3;a.abre=.34}
  switch(this.est){
  case'dribla':{O.hip=mix(.90,.84,clamp(sp/3));O.lean=.16+.05*sp;let x,y,z,per=mix(.64,.50,clamp(sp/4));const f0=this.ph%1;let s_;if(this.cr){const c=this.cr
      // Recibir el bote anterior antes de empujar con la mano de salida.
      if(c.pre>0)c.pre=Math.max(0,c.pre-h)
      else c.t+=h/.42
      const u=clamp(c.t),e=smooth(0,1,u)
      x=mix(-k*.36,k*.36,e);y=-.79
      s_=Math.abs(2*u-1)
      z=R+.73*(1-(1-s_)**2)
      O.side=k*.13*Math.sin(u*Math.PI);O.hip=.81
      O.twist=k*.18*Math.sin(u*2*Math.PI)
      if(!c.p&&u>=.5){c.p=1;this.ev('pique',{p:W([x,y,0]),f:6.9,q:this.q})}
      b.p=W(lerp(c.p0,[x,y,z],smooth(0,.18,.18-c.pre)))
      if(c.t>=1){this.cr=null;this.ph=.82;this.ev('recibeCruce',{q:this.q,p:b.p})}}
    else{this.ph+=h/per;const f=this.ph%1
      // Hombro y pelvis acompañan la recepción del bote y liberan la mano de protección.
      const toma=Math.cos(2*f*Math.PI),carga=clamp(sp/3)
      O.hip+=.018*toma
      O.side=k*(.038+.025*toma)
      O.twist=-k*(.09+.043*Math.sin(f*2*Math.PI))*(1-.45*carga)
      a.pivote=-k*.042*(1-carga)
      if(f0<.5&&f>=.5)this.ev('pique',{p:W([k*.36,-.76,0]),f:5+sp*.3,q:this.q});s_=Math.abs(2*f-1);x=k*(.35+.02*Math.sin(a.t*3));y=-.76-.05*sp;z=R+(mix(.86,.76,clamp(sp/4)))*(1-(1-s_)**2);const p=W([x,y,z]);b.p=this.desdeP(p)}
    b.v=V();const w=(this.cr?16:9)*(this.k);b.R=mm(rot(D([1,0,0]),h*(9)),b.R);if(this.cr)b.R=mm(rot(D([0,1,0]),h*w*.6),b.R);
    if(s_>.50&&!(this.cr&&this.cr.t<.5)&&this.tr>.1){a.mano(s,0,D([k*.8,.2,0]));Object.assign(a.manos[s],{hold:b.p,n:D([-k*.12,.10,-1]),f:D([-k*.12,-1,-.05]),g:'d'})}else a.mano(s,W([k*(this.cr?.40:.35),-.62-.05*sp,.98]),D([k*.8,.3,.1]),D([-k*.05,-.9,-.25]),D([-k*.05,.22,-1]),DEDOS.garra,9);
    if(this.cr&&this.cr.t<.23&&this.cr.pre<.045){
      a.mano(o,0,D([-k*.8,.2,0]))
      Object.assign(a.manos[o],{hold:b.p,n:D([k*.15,.1,-1]),f:D([k*.15,-1,-.05]),g:'d'})
    }else if(this.cr&&this.cr.t<.55){a.mano(o,W([-k*.24,-.66,.92]),D([-k*.9,.1,-.1]),D([k*.55,-.8,-.2]),D([k*.8,-.2,-.5]),DEDOS.garra,10)}else guard();break}
  case'tiro':{const t=this.t;let tj=.30;O.hip=t<.30?mix(.90,.80,smooth(0,.22,t)):.99;O.lean=.06;O.twist=0;const c0=this.desde,c1=[k*.07,-.46,1.16],c2=[k*.13,-.53,ey-.05],c3=[k*.13,-.58,ey+.44];let p;const cam=this.cam;if(t<.16)p=lerp(c0,c1,smooth(0,.16,t));else p=lerp(c1,c2,smooth(.16,.38,t));
    const rel=this.pedido!=null;let ex=0;if(cam){if(rel){ex=smooth(0,.10,t-this.tcam);if(!this.sj){this.sj=1;this.salta(1.9)}}}else{if(t>tj&&!this.sj){this.sj=1;this.salta(2.72)}ex=smooth(.42,.60,t);if(!rel&&t>.96)this.pedido=t}
    p=lerp(p,c3,ex);b.p=W(p);b.v=V();const pr=lerp([k*.02*-1,-.62,.55],[0,-.86,.10],ex);a.mano(s,0,D([k*.45,-.25,-1]));Object.assign(a.manos[s],{hold:b.p,n:D([-k*.02,-.62,.55]),f:D([k*.05,.35,.9]),g:'a'});if(ex<.55){a.mano(o,0,D([-k*.7,-.2,-1]));Object.assign(a.manos[o],{hold:b.p,n:D([k*1,-.12,.12]),f:D([-k*.05,-.25,1]),g:'b'})}else a.mano(o,W([-k*.20,-.46,ey+.12]),D([-k*.6,-.3,-1]),D([k*.05,-.35,1]),D([k*1,-.1,0]),DEDOS.muneca,8);
    if(cam?rel&&t-this.tcam>=.10:rel&&t>=Math.max(.40,this.pedido)){this.sj=0;const o_=cam?this.alSoltarCam(this.gesto):this.alSoltar(this.pedido);this.lanza(b.p,o_);this.est='sigue';this.t=0}break}
  case'amague':{const t=this.t;O.hip=mix(.95,.82,smooth(0,.3,t));O.lean=.12;const p=lerp(lerp(this.zA,[k*.06,-.38,ey-.02],smooth(0,.10,t)),[k*.12,-.42,1.02],smooth(.14,.34,t));b.p=W(p);a.mano(s,0,D([k*.45,-.25,-1]));Object.assign(a.manos[s],{hold:b.p,n:D([-k*.02,-.62,.55]),f:D([k*.05,.35,.9]),g:'a'});a.mano(o,0,D([-k*.7,-.2,-1]));Object.assign(a.manos[o],{hold:b.p,n:D([k*1,-.12,.12]),f:D([-k*.05,-.25,1]),g:'b'});this.sj=0;if(t>.38){this.est='dribla';this.ph=.95;this.desde=b.p.slice();this.tr=0}break}
  case'sigue':{const t=this.t;O.hip=.97;O.lean=-.02;const q=smooth(.32,.62,t);a.mano(s,W(lerp([k*.12,-.50,ey+.26],[k*.28,-.36,1.0],q)),D([k*.3,-.3,-1]),D(lerp([k*.02,-.93,-.22],[0,-.6,-.7],q)),D(lerp([0,-.24,-.97],[-k*.6,0,-.7],q)),DEDOS.muneca,q>0?5:11);a.mano(o,W(lerp([-k*.24,-.44,ey+.06],[-k*.28,-.34,1.0],q)),D([-k*.6,-.2,-1]),D([k*.05,-.5,.8-q]),D([k*1,-.1,0]),DEDOS.muneca,6);if(t>.75)this.est='libre';break}
  case'bandeja':{const t=this.t;if(!this.sj&&t>.10){this.sj=1;this.salta(3.15)}O.hip=.98;O.lean=0;a.recoge=smooth(.10,.34,t);const p=lerp(lerp(this.desde,[k*.08,-.36,1.35],smooth(0,.16,t)),[k*.12,-.52,ey+.52],smooth(.16,this.dur,t));b.p=W(p);a.mano(s,0,D([k*.6,-.1,-1]));Object.assign(a.manos[s],{hold:b.p,n:D([-k*.05,-.35,.75]),f:D([0,-.85,.4]),g:'a'});if(t<.24){a.mano(o,0,D([-k*.7,0,-1]));Object.assign(a.manos[o],{hold:b.p,n:D([k*1,-.1,.1]),f:D([0,-.6,.7]),g:'b'})}else a.mano(o,W([-k*.32,-.40,1.35]),D([-k*.7,.2,-.6]),D([0,-.7,.5]),D([k*.6,-.6,0]),DEDOS.garra,7);if(t>=this.dur){this.sj=0;const c=this.marca?this.marca(b.p):0,g=()=>(Math.random()+Math.random()+Math.random()-1.5)*.9;this.lanza(b.p,{pot:g()*(.012+.05*c),dir:g()*(.02+.09*c),e:0,c,tipo:'bandeja',ang:arcoBandeja(b.p)});a.vel=[(this.meta[0]-this.p0[0])*.7,(this.meta[1]-this.p0[1])*.7,0];this.est='sigue';this.t=0}break}
  case'volcada':{const t=this.t,T=this.dur,u=clamp(t/T);O.lean=mix(.1,.18,u);O.hip=.98;a.recoge=.8*smooth(.08,.34,t)*(1-smooth(T,T+.24,t));const zt=1.12;this.zc=zt;if(t<T){a.z=t<.10?.002:zt*Math.sin(Math.min(1,(t-.10)/(T-.10))*1.5708)}const up=smooth(.10,T-.06,t);const L=lerp(lerp(this.desde,[k*.03,-.34,1.3],smooth(0,.12,t)),[0,-.42,ey+.62],up);if(!this.met){b.p=W(L);if(u>.72){const aro=[0,0,ALTO+.16];b.p=lerp(b.p,aro,smooth(.72,1,u))}for(const q of[s,o]){const g=q==s?k:-k;a.mano(q,0,D([g*.8,.1,-.5]));Object.assign(a.manos[q],{hold:b.p,n:D([-g*.75,-.35,-.15]),f:D([0,-.55,.75]),g:'b'})}
     if(t>=T){this.met=1;this.tiene=false;b.suelta([0,0,ALTO+.10],[0,0,-4.4],D([-9,0,0]).map(x=>x),this.q);this.ult={tipo:'volcada',D:Math.hypot(this.p0[0],this.p0[1]),pot:0,dir:0,c:0,tres:false};this.colg=.75;b.vib=1;this.ev('mate',{q:this.q})}}
    if(this.met){O.lean=.12;const an=Math.atan2(-a.pos[1],-a.pos[0]),bal=Math.sin(t*7)*.05*Math.exp(-(t-T)*1.5);O.side=bal;if(this.colg>0){for(const [q,g] of[['R',-1],['L',1]]){const da=g*.62+Math.PI,x=.238*Math.cos(an+da),y=.238*Math.sin(an+da),w=[x,y,ALTO+.035],at=D([0,.085,.03]);a.mano(q,add(w,at),D([g*.7,.3,-.3]),D([0,-1,.12]),D([0,-.1,-1]),DEDOS.aro,16)}}else{for(const [q,g] of[['R',-1],['L',1]])a.mano(q,W([g*.36,-.38,1.35]),D([g*.8,.3,-.4]),D([0,-.7,.3]),D([0,-.3,-1]),DEDOS.garra,6);if(a.z<=.001){this.est='libre';this.met=0;this.t=0}}}break}
  default:{const g=this.guardia,up=this.arriba;O.hip=mix(.95,mix(.80,.96,up),g);O.lean=mix(.09,mix(.38,.0,up),g);a.abre=mix(.17,.33,g*(1-up*.6));if(this.quiebre>0){const q=this.ladoQ||1;O.hip=.74;for(const [s1,g1] of[['R',-1],['L',1]])a.mano(s1,W([g1*(g1==q?.66:.55),g1==q?-.12:-.42,g1==q?1.32:.80]),D([g1*.5,.5,-.5]),D([g1*.7,-.5,g1==q?.4:-.2]),D([-g1*.1,-.8,-.4]),DEDOS.garra,5);O.side=-q*.22;O.lean=.32;O.twist=-q*.3;break}
    if(this.manosCam&&this.manosCam(W,D))break
    const lat=clamp((a.vel[0]*Math.cos(a.yaw)+a.vel[1]*Math.sin(a.yaw))*.33,-1,1)
    const marca=g&&b?.p?clamp(this.loc(b.p)[0]*2.5,-1,1):0
    this.perfil=(this.perfil||0)+(marca-(this.perfil||0))*(1-Math.exp(-h*6))
    const lado=this.perfil
    if(g){
     a.pivote=lado*.085*(1-up)
     O.twist=lado*.17*(1-.65*up)
     O.side=lat*.09+lado*.044
     O.hip-=.035*Math.abs(lat)*(1-up)
     a.abre-=.058*Math.abs(lat)
    }
    for(const [s1,g1] of[['R',-1],['L',1]]){
     const fuerte=g1*lado
     const baja=g?[g1*(.625-.094*fuerte),-.41-.15*fuerte,1.035-.132*fuerte+.04*lat*g1]:[g1*.27,-.24,.96]
     const alta=g?[g1*(.265-.17*fuerte),-.415-.048*fuerte,ey+.35+.11*fuerte]:[g1*.17,-.40,ey+.46]
     const w=lerp(baja,alta,up);a.mano(s1,W(w),D(lerp(g?[g1*.45,.4,-1]:[g1*.6,.7,-.4],[g1*.6,0,-1],up)),D(lerp(g?[g1*.42,-.65,.30-.46*fuerte]:[0,-.35,-1],[g1*.06,-.28,1],up)),D(lerp(g?[-g1*.1,-.8,.2]:[-g1*1,0,0],[-g1*.05,-1,.22],up)),up>.5?DEDOS.abierto:g?DEDOS.garra:DEDOS.suelto,this.robando>0?14:up>.5?9:6)}if(this.robando>0){const s1=this.manoR||'R',g1=s1=='R'?-1:1;a.mano(s1,this.objR||W([g1*.1,-.85,.8]),D([g1*.6,.3,-.4]),D([-g1*.3,-.9,-.2]),D([-g1*.6,-.3,-.5]),DEDOS.garra,15)}}}
  this.robando=Math.max(0,(this.robando||0)-h);a.cuelga=this.colg>0?1:0;a.dirMira=this.mira||D([0,-1,-.05]);a.update(h,a);for(const q of'LR'){const p=a.palma(q),v=this.palma[q]?mul(sub(p,this.palma[q]),1/h):V();this.palmaV[q]=len(v)>14?mul(nrm(v),14):v;this.palma[q]=p}}
 desdeP(p){if(this.tr<.16&&this.desde&&this.desde[2]!=null){return lerp(this.desdeW||(this.desdeW=this.b.p.slice()),p,smooth(0,.16,this.tr))}this.desdeW=null;return p}
 colisiones(L){const c=this.a.r,z=this.palma;if(z.L)for(const q of'LR')L.push({p:z[q],r:.085,v:this.palmaV[q],mano:1,duenio:this.q});const h=c.p('head');L.push({p:add(h,[0,0,.08]),r:.12,duenio:this.q,v:V()});for(const [n,r]of[['spine01',.19],['spine03',.18],['root',.18]])L.push({p:c.p(n),r,duenio:this.q,v:[this.a.vel[0],this.a.vel[1],0]});for(const s of'LR'){L.push({p:c.p('lowerarm01.'+s),r:.055,duenio:this.q,v:V()});L.push({p:c.p('lowerleg01.'+s),r:.08,duenio:this.q,v:V()})}}
}
