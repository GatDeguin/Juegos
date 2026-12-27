// Lectura del gesto: escala por mínimos cuadrados (≈ profundidad), pinza, puntería filtrada e impulso balístico. Lógica pura.
export class OneEuro{constructor(mc=1.2,be=.02,dc=1){this.mc=mc;this.be=be;this.dc=dc;this.x=null;this.dx=0}static a(dt,c){const r=2*Math.PI*c*dt;return r/(r+1)}f(x,dt){if(this.x===null){this.x=x;return x}const d=(x-this.x)/dt;this.dx+=OneEuro.a(dt,this.dc)*(d-this.dx);this.x+=OneEuro.a(dt,this.mc+this.be*Math.abs(this.dx))*(x-this.x);return this.x}reset(){this.x=null;this.dx=0}}
const D=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
/** escala imagen/mundo (alturas de imagen por metro), robusta a la orientación de la mano */
export function scaleOf(lm,wl,asp){let mx=0,my=0,wx=0,wy=0;for(let i=0;i<21;i++){mx+=lm[i][0]*asp;my+=lm[i][1];wx+=wl[i][0];wy+=wl[i][1]}mx/=21;my/=21;wx/=21;wy/=21;let n=0,d=0;for(let i=0;i<21;i++){const a=wl[i][0]-wx,b=wl[i][1]-wy;n+=(lm[i][0]*asp-mx)*a+(lm[i][1]-my)*b;d+=a*a+b*b}return n/(d||1e-9)}
export const pinchOf=wl=>Math.min(D(wl[4],wl[8]),D(wl[4],wl[12])+.004)/(D(wl[0],wl[9])||.09);
export class Gesture{
 constructor(o={}){Object.assign(this,{gain:1.35,ref:1.9,closeT:.58,openT:.75,lo:.45,hi:.92,assist:true},o);this.fx=new OneEuro(1.0,14);this.fy=new OneEuro(1.0,14);this.fp=new OneEuro(5,2);this.h=[];this.st='none';this.aim=[0,0];this.cool=0;this.lost=0;this.ev=[]}
 reset(a=[0,0]){this.aim=[...a];this.anchor=null;this.st='none';this.ah=[];this.h=[];this.lost=0}
 emit(e){this.ev.push(e)}
 /** devuelve eventos: agarra, suelta, impulso, amague, tiro{pow,dx,dy,src} */
 push(t,lm,wl,asp=1.333){this.ev=[];const T=t/1000;const dt=this.T?Math.min(.2,Math.max(.004,T-this.T)):.033;this.T=T;
  if(!lm){this.lost+=dt;if(this.st==='swing'){const g=this.gmax;if(this.lost>.045&&g>.09)this.fire('perdida');else if(this.lost>.25)this.cancel()}else if(this.lost>.45&&this.st!=='none'){this.st='none';this.anchor=null;this.h=[];this.emit({k:'perdida'})}return this.ev}
  if(this.lost>.3){this.h=[];this.anchor=null;this.fx.reset();this.fy.reset()}this.lost=0;
  const S=Math.max(.05,scaleOf(lm,wl,asp)),ls=Math.log(S);let px=0,py=0;for(const i of[0,5,9,13,17]){px+=lm[i][0]*asp/5;py+=lm[i][1]/5}
  const p=this.fp.f(pinchOf(wl),dt),tip=(lm[8][1]+lm[12][1])/2-lm[0][1];this.pinch=p;this.S=S;
  // umbrales personales: siguen el mínimo y el máximo recientes de esta mano
  this.lo+=(p<this.lo?.25:.0015)*(p-this.lo);this.hi+=(p>this.hi?.25:.0015)*(p-this.hi);const rg=Math.max(.30,this.hi-this.lo);this.closeT=Math.max(.40,Math.min(.62,this.lo+.34*rg));this.openT=Math.max(this.closeT+.12,Math.min(.84,this.lo+.66*rg));
  this.h.push({T,ls,px,py,p,fl:tip/S/.09});while(this.h.length>40)this.h.shift();
  // velocidad por regresión sobre ~100 ms, o tres muestras si la cámara es lenta
  const h3=this.h.at(-3),w=this.h.filter(q=>T-q.T<.115||(h3&&q.T>=h3.T&&T-q.T<.42));let v=0,fv=0;if(w.length>=2){const n=w.length,mt=w.reduce((a,q)=>a+q.T,0)/n,ml=w.reduce((a,q)=>a+q.ls,0)/n,mf=w.reduce((a,q)=>a+q.fl,0)/n;let a=0,b=0,c=0;for(const q of w){a+=(q.T-mt)*(q.ls-ml);c+=(q.T-mt)*(q.fl-mf);b+=(q.T-mt)**2}v=a/(b||1e-9);fv=c/(b||1e-9)}
  this.v=v;const e=this.e=v+.10*Math.max(0,fv);
  if(this.st==='none')this.st='open';
  if(this.st==='open'){if(p<this.closeT&&T>this.cool){this.st='held';this.t0=T;this.anchor=[px,py,...this.aim];this.fx.reset();this.fy.reset();this.emit({k:'agarra'})}}
  if(this.st==='held'){this.track(px,py,S,dt);
   const gr=ls-Math.min(...this.h.filter(q=>T-q.T<.38).map(q=>q.ls));
   if(p>this.openT&&!(e>.85&&gr>.10&&T-this.t0>.15)){this.st='open';this.emit({k:'suelta'})}
   else if(T-this.t0>.15&&e>.85&&(w.length>=3||(w.length===2&&dt>.08))&&(gr>.03||e>1.4)){this.st='swing';this.ts=T;this.pk=e;this.tpk=T;const past=this.h.filter(q=>T-q.T<.38);this.ls0=Math.min(...past.map(q=>q.ls));this.fl0=Math.min(...past.map(q=>q.fl));this.gmax=0;const bf=this.ah.filter(q=>T-q[0]>.10);this.lock=bf.length?bf.at(-1).slice(1):[...this.aim];this.p0=[px,py,S];this.emit({k:'impulso'})}}
  if(this.st==='swing'){const g=ls-this.ls0+.10*Math.max(0,fl(this)-this.fl0);this.gmax=Math.max(this.gmax,g);if(e>this.pk){this.pk=e;this.tpk=T}
   const op=p>this.openT-.05;this.end=[px,py,S];
   if(op&&this.gmax>.045)this.fire('pinza');else if(this.assist&&this.gmax>.15&&e<this.pk*.35)this.fire('extension');else if(T-this.ts>.5||(e<.12&&this.gmax<.12))this.cancel()}
  return this.ev;function fl(o){return o.h.at(-1).fl}}
 track(px,py,S,dt){const a=this.anchor;const m=S*1;const x=a[2]-(px-a[0])/m*this.gain,y=a[3]-(py-a[1])/m*this.gain;const c=(v,r)=>Math.max(-r,Math.min(r,v));this.aim=[c(this.fx.f(x,dt),.26),c(this.fy.f(y,dt),.26)];(this.ah=this.ah||[]).push([this.T,...this.aim]);if(this.ah.length>40)this.ah.shift()}
 fire(src){const pw=Math.max(.74,Math.min(1.30,(this.pk/this.ref)**.5));this.ref+=.12*(Math.max(.9,Math.min(6,this.pk))-this.ref);const e=this.end||this.p0,lat=-(e[0]-this.p0[0])/((e[2]+this.p0[2])/2);const late=Math.max(-.08,Math.min(.10,this.T-this.tpk-.03));this.st='open';this.cool=this.T+.45;this.aim=[...this.lock];this.emit({k:'tiro',src,pow:pw,x:this.lock[0],y:this.lock[1],dx:Math.max(-.035,Math.min(.035,lat*.16)),dy:src==='pinza'?-late*.16:0,peak:this.pk})}
 cancel(){this.st='held';this.t0=this.T;this.aim=[...this.lock];this.anchor=null;const q=this.h.at(-1);if(q)this.anchor=[q.px,q.py,...this.aim];this.emit({k:'amague'})}
}
