// dinamica de la moto a paso fijo. Y hacia arriba, d + = derecha de la marcha
import {clamp,mix,wrap,sstep} from './mate.js'
import {cruceTajo} from './carrera.js'
import {protecciones,resolverProtecciones} from './protecciones.js'
export const HZ=240,DT=1/HZ,G=9.81
export const M=190,I=44,RF=.345,RR=.336,XF=.76,XR=-.72,HD=.66,REC=.30
const OFF=[-.27,-.18,-.09,0,.09,.18,.27]
export const TRUCOS=[null,{id:'mano',n:'Una mano',v:320},{id:'manos',n:'Sin manos',v:620},{id:'superman',n:'Superman',v:900},{id:'nacnac',n:'Nac-nac',v:540}]
export const entrada=()=>({gas:0,freno:0,giro:0,comp:0,lean:0,whip:0,flip:0,truco:0,envion:0})
export class Moto{
  constructor(ter,op={}){this.t=ter;this.p=ter.p;this.op=Object.assign({asist:.5,pot:1,mu:1,susp:1,rel:0,tol:1},op);this.l={i:-1};this.ev=[];this.n0={x:0,y:1,z:0};this.poner(0,0,0)}
  poner(s,d=0,v=0){const e=this.p.en(s,d);this.x=e.x;this.z=e.z;this.yaw=Math.atan2(e.tz,e.tx);const h=a=>this.t.alt(e.x+e.tx*a,e.z+e.tz*a),a=h(XF),b=h(XR)
    this.protecciones=protecciones(this.t)
    this.amortigua=0;this.apoyo=0;this.tContacto=0;this.ultimoContacto=null;this.horquilla=0;this.vHorquilla=0
    this.pit=Math.atan2(a-b,XF-XR);this.y=Math.max((a+b)/2,h(0)-.1)+.9;this.vx=e.tx*v*Math.cos(this.pit);this.vz=e.tz*v*Math.cos(this.pit);this.vy=v*Math.sin(this.pit)
    Object.assign(this,{wy:0,wp:0,roll:0,yo:0,ro:0,wyo:0,wro:0,cf:.1,cr:.1,pre:0,hd:HD,aire:0,suelo:3,tAire:0,flipA:0,flips:0,tr:0,trT:0,trP:0,spin:0,spinF:0,cai:0,pred:null,maxY:0,s0:0,desliza:0,vel:v,rpm:.2,gx:0,cruz:0,salto0:null,g0:0,viento:0,nf:900,nr:900,inmune:.6})
    {const c=Math.cos(this.yaw),q=Math.sin(this.yaw),a=Math.cos(this.pit),b=Math.sin(this.pit);this.hx=c;this.hz=q;this.rx=-q;this.rz=c;this.fx=c*a;this.fy=b;this.fz=q*a;this.ux=-c*b;this.uy=a;this.uz=-q*b}this.l.i=-1;this.p.loc(this.x,this.z,this.l);this.s=this.l.s;this.d=this.l.d;return this}
  ejes(){const cy=Math.cos(this.yaw),sy=Math.sin(this.yaw),cp=Math.cos(this.pit),sp=Math.sin(this.pit);this.fx=cy*cp;this.fy=sp;this.fz=sy*cp;this.rx=-sy;this.rz=cy;this.ux=-cy*sp;this.uy=cp;this.uz=-sy*sp;this.hx=cy;this.hz=sy}
  rueda(del,inp,F){const xf=del?XF:XR,R=del?RF:RR,t=this.t,hx0=this.x+this.fx*xf-this.ux*this.hd,hy=this.y+this.fy*xf-this.uy*this.hd,hz0=this.z+this.fz*xf-this.uz*this.hd
    let g=-1e9;const sg=this.fx*this.hx+this.fz*this.hz>=0?1:-1;for(let i=0;i<7;i++){const o=OFF[i],a=t.alt(hx0+this.hx*o*sg,hz0+this.hz*o*sg)+Math.sqrt(R*R-o*o)-R;if(a>g)g=a}
    const gap=hy-R-g;if(gap>=0||this.uy<.12){if(del)this.cf=0;else this.cr=0;if(gap>=0)return 0}
    const c=Math.min(-gap*Math.min(1.25,1/Math.max(this.uy,.5)),.75);if(del)this.cf=Math.min(c,REC);else this.cr=Math.min(c,REC)
    const n=t.normal(hx0,hz0,this.n0,.3),px=hx0-this.x-n.x*R,py=hy-this.y-n.y*R,pz=hz0-this.z-n.z*R
    // velocidad del punto: v + w x r, w = R*wp
    const wx=this.rx*this.wp,wz=this.rz*this.wp,vx=this.vx-wz*py,vy=this.vy+wz*px-wx*pz,vz=this.vz+wx*py
    const cv=-(vx*n.x+vy*n.y+vz*n.z),S=this.op.susp;let N=(7600*c+2.1e5*c*c*c)*S+(cv>0?(700+260*this.pre)*cv:1250*cv);if(c>REC)N+=9e4*(c-REC)+(cv>0?1800*cv:0);// Mayor resistencia hidráulica al extenderse después de un impacto.
    // Una recepción fuerte disipa energía en los cartuchos y las piernas.
    const golpe=this.amortigua>0?Math.min(1,this.amortigua*4):this.tAire>.32?1:0
    if(cv<0)N=(N+cv*golpe*1020)*(.74-.38*golpe)
    else N+=cv*golpe*890
    N=clamp(N,0,16000)
    const fn=this.fx*n.x+this.fy*n.y+this.fz*n.z;let tx=this.fx-n.x*fn,ty=this.fy-n.y*fn,tz=this.fz-n.z*fn;let q=1/(Math.hypot(tx,ty,tz)+1e-6);tx*=q;ty*=q;tz*=q
    const rn=this.rx*n.x+this.rz*n.z;let sx=this.rx-n.x*rn,sy=-n.y*rn,sz=this.rz-n.z*rn;q=1/(Math.hypot(sx,sy,sz)+1e-6);sx*=q;sy*=q;sz*=q
    const mu=this.op.mu*this.agarre,vl=vx*tx+vy*ty+vz*tz,vs=vx*sx+vy*sy+vz*sz;let L=0
    if(!del){const v=Math.max(Math.abs(vl),5),P=19500*this.op.pot*(1+.55*this.env)*(this.op.rel?1.04:1);let e=inp.gas*Math.min(P/v,1620+(this.op.rel?-110:110));const tope=this.op.rel?28:26;e*=1-sstep(tope-3,tope+(this.env?4:0),vl);const mx=mu*N*1.05;this.desliza=Math.max(0,e-mx)/900;L+=Math.min(e,mx)}
    const br=inp.freno*(del?.95:.7)*mu*N;L-=Math.sign(vl)*Math.min(br,Math.abs(vl)*M*30)
    const lim=Math.sqrt(Math.max((mu*N)**2-L*L*.55,(mu*N*.35)**2)),T=clamp(-vs*M*.5*22,-lim,lim);if(!del)this.cruz=vs
    const fx=n.x*N+tx*L+sx*T,fy=n.y*N+ty*L+sy*T,fz=n.z*N+tz*L+sz*T;F.x+=fx;F.y+=fy;F.z+=fz
    // momento de cabeceo; el piloto compensa buena parte del par de traccion
    const kL=L>0?.34:.36,ax=n.x*N+tx*L*kL,ay=n.y*N+ty*L*kL,az=n.z*N+tz*L*kL;F.t+=this.rx*(py*az-pz*ay)+this.rz*(px*ay-py*ax);F.n+=n.y;F.nx+=n.x;F.nz+=n.z;F.nn+=n.y;return N}
  paso(inp){
    const o=this.op,F=this._F||(this._F={});F.x=F.y=F.z=F.t=F.n=F.nx=F.nz=F.nn=0;this.inmune=Math.max(0,this.inmune-DT)
    if(this.cai){this.caida();return}
    this.env=inp.envion&&this.envT>0?1:0;if(this.env)this.envT-=DT
    // carga y estiron
    const obj=clamp(inp.comp);this.pre+=clamp(obj-this.pre,-DT/.12,DT/.16);this.hd=HD-.15*this.pre
    const lp=this.p.loc(this.x,this.z,this.l),wv=lp.s-(this.s%this.p.L+this.p.L)%this.p.L;let ds=wv;if(ds>this.p.L/2)ds-=this.p.L;if(ds<-this.p.L/2)ds+=this.p.L;this.s+=ds;this.d=lp.d
    const fuera=Math.abs(this.d)-this.p.w*.62;this.agarre=(this.p.def.mu||1)*(fuera>0?mix(1,.72,clamp(fuera/2)):1)
    this.amortigua=Math.max(0,this.amortigua-DT)
    this.ejes();const v=Math.hypot(this.vx,this.vy,this.vz),vh=this.vx*this.hx+this.vz*this.hz;this.vel=v
    this.nf=this.rueda(true,inp,F);this.nr=this.rueda(false,inp,F);const cont=(this.nf>0)+(this.nr>0)
    // resistencia
    const dr=.55*v+(cont?(40+13*v)*(fuera>0?2.6:1)*.5:0),iv=v>.05?1/v:0;F.x-=this.vx*iv*dr*Math.min(1,v);F.y-=cont?this.vy*iv*dr*.3:0;F.z-=this.vz*iv*dr*Math.min(1,v)
    if(this.viento&&!cont){F.x+=-this.hz*this.viento*M;F.z+=this.hx*this.viento*M}
    this.vx+=F.x/M*DT;this.vy+=(F.y/M-G)*DT;this.vz+=F.z/M*DT;this.x+=this.vx*DT;this.y+=this.vy*DT;this.z+=this.vz*DT
    if(cont){this.tierra(inp,F,cont,v,vh)}else this.volar(inp,v)
    resolverProtecciones(this,DT)
    // Recorrido adicional por un golpe frontal. La rueda vuelve a extenderse
    // con amortiguación, sin superar los 30 cm de la horquilla.
    if(this.vHorquilla||this.horquilla){
      this.vHorquilla-=(460*o.susp*this.horquilla+24*this.vHorquilla)*DT
      this.horquilla+=this.vHorquilla*DT
      if(this.horquilla<0)this.horquilla=this.vHorquilla=0
      this.cf=Math.min(REC,this.cf+this.horquilla)
    }
    // Límite blando de respaldo en los tramos abiertos.
    const lm=this.limite(this.s);const ex=this.d>lm[1]?this.d-lm[1]:this.d<lm[0]?this.d-lm[0]:0;if(ex){const k=clamp(ex,-1.5,1.5)*48,nx=lp.tz,nz=-lp.tx;this.vx+=nx*k*DT;this.vz+=nz*k*DT;const vd=-(this.vx*lp.tz-this.vz*lp.tx);if(vd*ex>0){const f=1-4*DT;this.vx-=-lp.tz*vd*(1-f);this.vz-=lp.tx*vd*(1-f)}if(Math.abs(ex)>.35){const q=ex-Math.sign(ex)*.35;this.x+=lp.tz*q;this.z-=lp.tx*q;const vl=-(this.vx*lp.tz-this.vz*lp.tx);if(vl*ex>0){this.vx+=lp.tz*vl;this.vz-=lp.tx*vl}}if(Math.abs(ex)>.25&&v>4)this.toca=1}
    // piso de seguridad: nunca atraviesa
    const gy=this.t.alt(this.x,this.z);if(this.y<gy+.34){this.y=gy+.34;if(this.vy<0)this.vy*=-.1}
    // ruedas y motor
    this.spin+=(vh/RR+(this.desliza+(cont?0:inp.gas*.6))*18)*DT;this.spinF+=vh/RF*DT;const rv=clamp(.16+v/27+(cont?0:inp.gas*.35)+this.desliza*.35+(v<4?inp.gas*.4:0),.13,1.08);this.rpm+=(rv-this.rpm)*DT*(rv>this.rpm?9:5);this.gx+=(inp.gas-this.gx)*DT*20
    if(this.y<gy-3||this.t.tajo(this.x,this.z)>16&&this.y<gy+7)this.caer('tajo')
  }
  limite(s){const L=this.p.L;s=(s%L+L)%L;const j=this.p.tj;if(j&&s>j.s-46&&s<j.s+j.largo+40)return[-19,this.p.w*.5+1.8];const w=this.p.w*.5+1.8;return[-w,w]}
  tierra(inp,F,cont,v,vh){
    if(this.aire&&this.tAire>.06){this.aterriza(inp,F,cont);if(this.cai)return}
    this.aire=0;this.tAire=0;this.suelo+=DT;this.salto0=null
    const o=this.op,ny=F.nn/cont,nr=(F.nx*this.rx+F.nz*this.rz)/cont,sg=Math.sign(inp.giro),mu=o.mu*this.agarre
    let gi=inp.giro;const a=o.asist;const rm0=Math.min(Math.abs(vh)/2.3+.05,Math.max(2.5,mu*G*1.02)/Math.max(Math.abs(vh),1))
    if(a>0){const e=this.p.en(this.s+.8+vh*.24),he=wrap(Math.atan2(e.tz,e.tx)-this.yaw),bl=this.p.w*.3,zj=this.limite(this.s)[0]<-15&&this.d<-this.p.w*.36,q=o.linea!==undefined?this.d-o.linea:zj&&this.s%this.p.L<this.p.tj.s+this.p.tj.largo+12?this.d+14:this.d>bl?this.d-bl:this.d<-bl?this.d+bl:0
      const rd=vh*e.k+2.6*(he-Math.atan(clamp(q*(o.linea!==undefined?.16:.13),-.6,.6)));gi=clamp(gi+clamp(rd/rm0,-1,1)*a*(1-.62*Math.abs(gi)),-1,1)}
    const g2=Math.sign(gi),lim=Math.max(2.5,mu*G*1.02+12*nr*g2/Math.max(ny,.4)),rm=Math.min(Math.abs(vh)/2.3+.05,lim/Math.max(Math.abs(vh),1))
    let r=gi*rm*(1+.16*inp.gas*Math.abs(gi));if(cont===1&&this.nf===0)r*=.6
    this.wy+=(r-this.wy)*Math.min(1,DT*(o.nervio||8.5));this.yaw+=this.wy*DT;if(this.yaw>7||this.yaw<-7)this.yaw=wrap(this.yaw)
    this.g0=gi;let lt=clamp(Math.atan(this.wy*vh/G)*1.08,-.92,.92)
    if(lt*this.apoyo>0)lt*=1-.92*Math.abs(this.apoyo)
    this.roll+=(lt-this.roll)*Math.min(1,DT*9)
    this.yo+=(clamp(-this.cruz*.045,-.4,.4)*0-this.yo)*DT*9;this.ro-=this.ro*DT*9;this.wyo=this.wro=0
    // cabeceo
    let T=F.t-this.wp*(cont===2?95:70);if(cont===1){const sl=this.pend(0);T+=clamp(wrap(sl-this.pit)*340,-190,190)}
    this.wp=clamp(this.wp+T/I*DT,-7,7);this.pit=wrap(this.pit+this.wp*DT)
    if(this.uy<.25&&!this.inmune)this.caer(this.pit>0?'cola':'trompa')
    this.soltarTruco(DT*8);this.flipA=0
  }
  pend(a){const e=.8,c=this.hx,s=this.hz,x=this.x+c*a,z=this.z+s*a;return Math.atan2(this.t.alt(x+c*e,z+s*e)-this.t.alt(x-c*e,z-s*e),2*e)}
  prever(){let t=0,x=this.x,y=this.y,z=this.z,vy=this.vy;const h=1/40;for(let i=0;i<200;i++){t+=h;x+=this.vx*h;z+=this.vz*h;vy-=G*h;y+=vy*h;if(y-.86<this.t.alt(x,z)){break}}
    const vv=Math.hypot(this.vx,this.vz)||1,c=this.vx/vv,s=this.vz/vv,e=1.1;const sl=Math.atan2(this.t.alt(x+c*e,z+s*e)-this.t.alt(x-c*e,z-s*e),2*e);const q=this.pred||(this.pred={});q.t=t;q.x=x;q.z=z;q.sl=clamp(sl,-.8,.6);q.vy=vy;return q}
  volar(inp,v){
    if(!this.aire){this.aire=1;this.tAire=0;this.maxY=this.y;this.pt=0;this.salto0={s:this.s,x:this.x,y:this.y,z:this.z,v};this.flipA=0;this.whM=0;this.trT=0;this.trL=[];this.suelo=0}
    this.tAire+=DT;this.maxY=Math.max(this.maxY,this.y);this.pt-=DT;if(this.pt<=0||!this.pred){this.prever();this.pt=1/30}
    const o=this.op,rest=this.pred.t;
    if(inp.flip&&this.tAire>.1&&(this.maxY-this.pred0()>-9)){const falta=2*Math.PI*(Math.floor((this.flipA+.6)/6.2832)+1)-this.flipA,vt=clamp(falta/Math.max(rest*.86,.45),3.2,8.2);this.wp+=(vt-this.wp)*Math.min(1,DT*9)}
    else{let tg=this.pred.sl;const e=wrap(tg-this.pit),gir=Math.abs(this.flipA)>.7&&Math.abs(e)>.5;const kp=gir?0:(2.5+11*o.asist)*sstep(0,.25,this.tAire);let ac=kp*e-this.wp*(gir?.55:(1.1+3.4*o.asist))+inp.lean*(5.2)+(inp.gas-.5)*.25;if(gir&&inp.lean===0&&this.wp>0)ac+=clamp(e+0,-.0,.0);this.wp=clamp(this.wp+ac*DT,-8,8)}
    const dp=this.wp*DT;this.flipA+=dp;this.pit=wrap(this.pit+dp)
    // giro cruzado
    const w=clamp(inp.whip+inp.giro*.35,-1,1),k=sstep(.05,.2,this.tAire)*sstep(.12,.42,rest);this.wyo+=((w*.95*k-this.yo)*34-this.wyo*8.5)*DT;this.yo+=this.wyo*DT;this.wro+=((w*.88*k-this.ro)*34-this.wro*8.5)*DT;this.ro+=this.wro*DT;this.whM=Math.max(this.whM,Math.abs(this.yo))
    this.roll-=this.roll*DT*2.5;this.wy-=this.wy*DT*2.2;this.yaw+=this.wy*DT*.35+wrap(Math.atan2(this.vz,this.vx)-this.yaw)*DT*(Math.hypot(this.vx,this.vz)>3?1.8:0)
    if(inp.truco&&this.tAire>.12){if(this.tr!==inp.truco&&this.trP<.1){this.tr=inp.truco;this.trT=0}if(this.tr===inp.truco){this.trP=Math.min(1,this.trP+DT*4.2);if(this.trP>.7)this.trT+=DT}else this.soltarTruco(DT*4.6)}else this.soltarTruco(DT*4.6)
  }
  pred0(){return this.pred?this.t.alt(this.pred.x,this.pred.z)-9:0}
  soltarTruco(q){if(this.trP>0){this.trP=Math.max(0,this.trP-q);if(this.trP===0){if(this.trT>.12&&this.aire)this.trL.push({id:this.tr,t:this.trT});this.tr=0;this.trT=0}}}
  aterriza(inp,F,cont){const A=this.tAire,ny=F.nn/cont;if(A<.3){return}
    this.amortigua=.42
    const nx=F.nx/cont,nz=F.nz/cont,vn=-(this.vx*nx+this.vy*ny+this.vz*nz),sl=Math.atan2(-(nx*this.hx+nz*this.hz),ny),e=wrap(this.pit-sl)*57.3,yo=Math.abs(this.yo)*57.3,ro=Math.abs(this.ro)*57.3,tol=this.op.tol;let q
    const L=this.trL||[],giros=Math.round(this.flipA/6.2832),dist=this.salto0?Math.hypot(this.x-this.salto0.x,this.z-this.salto0.z):0
    if(!this.inmune){if(this.trP>.55)q='manubrio';else if(e<-46*tol)q='trompa';else if(e>58*tol)q='cola';else if(yo>52*tol||ro>56*tol)q='cruzado';else if(vn>16.5*tol)q='plano'}
    if(q){this.ev.push({t:'aterriza',cal:-1,dist,A,vn});this.caer(q);return}
    const ae=Math.abs(e),cal=ae<13&&vn<6.2&&yo<15?3:ae<24&&vn<9&&yo<28?2:1;if(cal===1){const f=vn>9?.84:.9;this.vx*=f;this.vz*=f}
    const tr=L.slice();if(this.tr&&this.trT>.12)tr.push({id:this.tr,t:this.trT});this.ev.push({t:'aterriza',cal,dist,A,vn,e,tajo:cruceTajo(this.t,this.salto0,this),alto:this.maxY-this.t.alt(this.x,this.z),trucos:tr,giros,whip:this.whM*57.3,fz:clamp(vn/11)})
    this.yaw+=this.yo*.12;this.wp*=.45}
  caer(q){if(this.cai)return;if(this.t.tajo(this.x,this.z)>1.2)q='tajo';this.cai=1e-6;this.causa=q;this.trP=0;this.tr=0;this.env=0;this.ev.push({t:'caida',q,v:this.vel});this.aire=0}
  caida(){this.cai+=DT;const g=this.t.alt(this.x,this.z)+.35;this.vy-=G*DT;this.x+=this.vx*DT;this.y+=this.vy*DT;this.z+=this.vz*DT;if(this.y<g){this.y=g;const f=Math.exp(-2.6*DT);this.vx*=f;this.vz*=f;if(this.vy<0)this.vy*=-.25}this.vel=Math.hypot(this.vx,this.vz);this.rpm+=(.14-this.rpm)*DT*5
    const T=this.causa==='tajo'?1.7:2.1;if(this.cai>T){let s=this.s;const j=this.p.tj,L=this.p.L;if(j){const m=(s%L+L)%L;if(m>j.s-14&&m<j.s+j.largo+4)s+=j.s+j.largo+9-m}const e=this.envT;const S=s;this.poner(s,clamp(this.d,-2,2)*.5,7);this.s=S;this.envT=e;this.inmune=1.4;this.ev.push({t:'vuelve'})}}
}
