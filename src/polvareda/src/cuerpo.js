// webcam -> manubrio imaginario. El video no sale del equipo
import {clamp} from './mate.js'
class Euro{constructor(mc=1.2,be=.9){this.mc=mc;this.be=be;this.x=null;this.d=0}f(v,dt){if(this.x===null){this.x=v;return v}const a=c=>1/(1+1/(2*Math.PI*c*dt)),dv=(v-this.x)/dt;this.d+=(dv-this.d)*a(1.2);this.x+=(v-this.x)*a(this.mc+this.be*Math.abs(this.d));return this.x}}
// p: puntos normalizados de MediaPipe (imagen sin espejar), asp = ancho/alto
export function medir(p,w,asp){if(!p)return null;
  // quien juega mira a la camara: su lado izquierdo siempre cae a la derecha de la imagen. Si la red lo ve al reves, se corrigen los pares
  if(p[11].x<p[12].x){const c=a=>{const o=a.slice();for(const i of[11,13,15,17,19,21,23]){o[i]=a[i+1];o[i+1]=a[i]}return o};p=c(p);if(w)w=c(w)}
  const v=i=>(p[i].visibility??1),ok=i=>v(i)>(i>12?.3:.45)&&p[i].x>-.03&&p[i].x<1.03&&p[i].y>-.05&&p[i].y<1.05;if(!ok(11)||!ok(12))return null
  const X=i=>p[i].x*asp,Y=i=>p[i].y,hd=X(11)-X(12),sw=Math.hypot(hd,Y(11)-Y(12));if(sw<.06)return null;const cx=(X(11)+X(12))/2,cy=(Y(11)+Y(12))/2,I=ok(15),D=ok(16)
  const m={sw,cx,cy,oj:Y(0),I,D,ladoH:(Y(12)-Y(11))/sw,li:I?[(X(15)-cx)/sw,(Y(15)-cy)/sw]:null,ld:D?[(X(16)-cx)/sw,(Y(16)-cy)/sw]:null}
  m.cab=(cy-Y(0))/sw;if(I&&D){m.inc=Math.atan2(Y(16)-Y(15),Math.max(.05,X(15)-X(16)));m.mx=((X(15)+X(16))/2-cx)/sw;m.my=((Y(15)+Y(16))/2-cy)/sw;m.ab=Math.abs(X(15)-X(16))/sw}
  if(w){const e=i=>(w[i-4].z-w[i].z);m.ext=(e(15)+e(16))/2}return m}
export class Cuerpo{
  constructor(){this.activo=false;this.ref=null;this.m=null;this.o={giro:0,av:0,comp:0,whip:0,flip:0,truco:0};this.f={giro:new Euro(1.6,1.6),av:new Euro(1.1,.9),comp:new Euro(1.8,1.4),whip:new Euro(1.6,1.2)};this.visto=0;this.hz=0;this.lat=0;this.estado='apagada';this.cal=0;this.S=[];this.zurdo=false;this.sens=1;this.tr=0;this.trT=0;this.av0=0;this.envT=0}
  async encender(pack,tareas,obrero,dispositivo){this.estado='permiso';this.onE?.();const st=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:640},height:{ideal:480},frameRate:{ideal:60},facingMode:'user',...(dispositivo?{deviceId:{exact:dispositivo}}:{})},audio:false}).catch(e=>e.name==='OverconstrainedError'?navigator.mediaDevices.getUserMedia({video:true,audio:false}):Promise.reject(e));this.st=st;const v=this.v=document.createElement('video');v.muted=true;v.playsInline=true;v.srcObject=st;await v.play();st.getVideoTracks()[0].addEventListener('ended',()=>{this.estado='perdida';this.activo=false;this.onE?.()})
    this.estado='cargando';this.onE?.();const url=URL.createObjectURL(new Blob([tareas+'\n'+obrero],{type:'text/javascript'})),w=this.w=new Worker(url);await new Promise((ok,no)=>{w.onmessage=({data:d})=>d.listo?ok():d.error&&no(new Error(d.error));w.onerror=e=>no(new Error(e.message||'worker'));w.postMessage({pack})});w.onmessage=({data:d})=>{this.ocup=false;if(d.error){this.err=d.error;return}const now=performance.now();this.lat+=(now-d.t-this.lat)*.1;this.hz+=(1000/Math.max(8,now-(this.uR||now-33))-this.hz)*.1;this.uR=now;this.puntos=d.p;this.recibir(medir(d.p,d.w,v.videoWidth/v.videoHeight),now)};this.estado='buscando';this.activo=true;this.onE?.();this.bucle()}
  bucle(){if(!this.v)return;const f=async()=>{if(!this.v||!this.w)return;if(!this.ocup&&this.v.readyState>=2){this.ocup=true;try{const img=await createImageBitmap(this.v,{resizeWidth:320,resizeHeight:Math.round(320*this.v.videoHeight/this.v.videoWidth)});this.w.postMessage({img,t:performance.now()},[img])}catch{this.ocup=false}}this.v?.requestVideoFrameCallback?this.v.requestVideoFrameCallback(f):setTimeout(f,25)};f()}
  apagar(){this.st?.getTracks().forEach(t=>t.stop());this.w?.terminate();this.v&&(this.v.srcObject=null);this.v=this.w=this.st=null;this.activo=false;this.ref=null;this.estado='apagada';this.onE?.()}
  calibrar(){this.ref=null;this.S=[];this.cal=0;this.estado='buscando'}
  recibir(m,now){const dt=clamp((now-(this.ta||now-33))/1000,.008,.2);this.ta=now;if(!m){this.m=null;return}
    // un cuadro suelto con los hombros mal medidos no mueve la moto
    if(this.uS&&Math.abs(Math.log(m.sw/this.uS))>.13&&(this.nS=(this.nS||0)+1)<4)return;this.nS=0;this.uS=m.sw;this.m=m;this.visto=now
    if(!this.ref){const bien=m.I&&m.D&&m.ab>.55&&m.my>-.35;this.estado=!m.I||!m.D?'manos':!bien?'postura':'quieto';if(!bien){this.S=[];this.cal=Math.max(0,this.cal-dt*.6);return}const u=this.S[this.S.length-1];if(u&&(Math.abs(u.sw-m.sw)/m.sw>.06||Math.abs(u.mx-m.mx)>.16||Math.abs(u.my-m.my)>.16)){this.S=[];this.cal*=.5}this.S.push(m);this.cal=clamp(this.cal+dt/(this.tCal||3.2));if(this.cal>=1&&this.S.length>10){const q=k=>{const a=this.S.map(s=>s[k]).filter(Number.isFinite).sort((x,y)=>x-y);return a[a.length>>1]||0},qv=(k,j)=>{const a=this.S.map(s=>s[k][j]).sort((x,y)=>x-y);return a[a.length>>1]};this.ref={sw:q('sw'),cx:q('cx'),cy:q('cy'),inc:q('inc'),mx:q('mx'),my:q('my'),ab:q('ab'),ext:q('ext'),cab:q('cab'),ladoH:q('ladoH'),li:[qv('li',0),qv('li',1)],ld:[qv('ld',0),qv('ld',1)]};this.estado='listo';this.onE?.()}return}
    const r=this.ref,o=this.o,z=(x,d,f)=>Math.sign(x)*clamp((Math.abs(x)-d)/(f-d)),K=this.sens
    // avance: los hombros se agrandan al acercarse a la camara
    const es=Math.log(m.sw/r.sw),av=clamp(es/.125*K,-1.3,1.3);o.av=this.f.av.f(av,dt)
    const baja=(m.cy-r.cy)/r.sw-Math.max(0,es)*1.7;o.comp=clamp((this.f.comp.f(baja,dt)-.13/K)/(.30/K))
    const dq=(a,b)=>a?Math.hypot(a[0]-b[0],a[1]-b[1]):1.2,suelta=Math.max(dq(m.li,r.li),dq(m.ld,r.ld))>.78;if(m.I&&m.D&&!suelta){const g=(m.inc-r.inc)*57.3+(m.ladoH-r.ladoH)*14;o.giro=this.f.giro.f(z(g,3.2,27/K),dt);o.whip=this.f.whip.f(-z(m.mx-r.mx,.12,.52/K),dt)}else{o.giro*=Math.exp(-dt*3)}
    // trucos por separacion de cada puno respecto del manubrio calibrado
    const d=(a,b)=>a?Math.hypot(a[0]-b[0],a[1]-b[1]):1.2,dI=d(m.li,r.li),dD=d(m.ld,r.ld),ext=(m.ext??0)-(r.ext??0);const pecho=m.I&&m.D&&m.ab<r.ab*.72&&m.my<r.my-.10&&Math.hypot(m.mx-r.mx,0)<.35&&m.my>-.45;let t=0
    if(dI>.78&&dD>.78&&m.I&&m.D&&(m.ab>r.ab*1.35||m.my<-.5))t=2;else if(dI>.78&&dD<.5)t=1;else if(dD>.78&&dI<.5)t=4;else if(ext>.15&&es<-.02&&o.comp<.3&&baja<.10&&dI<.6&&dD<.6&&!pecho)t=3
    if(t===this.tr)this.trT+=dt;else{this.tr=t;this.trT=0}o.truco=this.trT>.07?t:0;this.fT=pecho?(this.fT||0)+dt:0;o.flip=this.fT>.09?1:0;this.arriba=m.li&&m.ld&&m.li[1]<-.55&&m.ld[1]<-.55?(this.arriba||0)+dt:0}
  escribir(i,m,dt){const now=performance.now(),per=now-this.visto,o=this.o;if(!this.ref){i.gas=i.freno=i.giro=i.comp=i.whip=i.lean=i.flip=i.truco=i.envion=0;return}
    const v=per<300?1:clamp(1-(per-300)/600);this.perdido=per>2000;if(m?.aire&&!this.enA)this.av0=o.av;this.enA=m?.aire;const s=this.zurdo?1:1
    i.gas=v<1?.45*v:clamp(.52+o.av*.95);i.freno=!m?.aire&&o.av<-.42?clamp((-o.av-.42)/.5)*v:0;if(i.freno>.05)i.gas=0;i.giro=o.giro*v*s;i.comp=o.comp*v;i.lean=m?.aire?clamp(-(o.av-this.av0)*1.15,-1,1)*v*(o.truco||o.flip?0:1):0;if(Math.abs(i.lean)<.22)i.lean=0;i.whip=m?.aire?o.whip*v:0;i.flip=v===1?o.flip:0;i.truco=v===1&&!o.flip?o.truco:0
    this.envT=!m?.aire&&o.av>.72?this.envT+dt:0;i.envion=this.envT>.35?1:0}
}
