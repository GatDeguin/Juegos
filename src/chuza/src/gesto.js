// Lectura del péndulo de frente a la cámara. Entra una pose por cuadro, con la hora del cuadro; sale puntería, fase y tiro.
const cl=(v,a,b)=>Math.min(b,Math.max(a,v));
export class Euro{constructor(min=1.2,beta=.02,d=1){this.min=min;this.beta=beta;this.d=d;this.x=null}
  f(v,t){if(this.x==null||t-this.t>600){this.x=v;this.dx=0;this.t=t;return v}const dt=Math.max(1e-3,(t-this.t)/1000);this.t=t;const A=c=>1/(1+1/(2*Math.PI*c*dt)),r=(v-this.x)/dt;this.dx+=A(this.d)*(r-this.dx);this.x+=A(this.min+this.beta*Math.abs(this.dx))*(v-this.x);return this.x}}
const I={R:{h:12,c:14,m:16,q:18,i:20,p:22,k:24},L:{h:11,c:13,m:15,q:17,i:19,p:21,k:23}};
export class Gesto{
  constructor(o={}){this.mano=o.mano||'R';this.corto=!!o.corto;this.cal=o.cal||null;this.habito={rpm:240,eje:38};this.reset();this.fx=new Euro(.9,.4);this.fa=new Euro(.9,.4);this.fh=new Euro(6,.9);this.log=[]}
  reset(){this.fase='nada';this.t0=0;this.hist=[];this.listoDesde=0;this.perdido=0;this.ev=null;this.min=1;this.pico=0}
  medir(L,ar=16/9){const s=I[this.mano],o=I[this.mano==='R'?'L':'R'],P=i=>[L[i].x*ar,L[i].y,L[i].visibility??1,L[i].z||0];const H=P(s.h),O=P(o.h),C=P(s.c),M=P(s.m),K=P(s.k),K2=P(o.k);
    const cx=(H[0]+O[0])/2,sw=Math.hypot(H[0]-O[0],H[1]-O[1]),tr=Math.abs((K[1]+K2[1])/2-(H[1]+O[1])/2);
    return {H,O,C,M,K,Q:P(s.q),N:P(s.i),T:P(s.p),cx,sw,tr,brazo:Math.hypot(C[0]-H[0],C[1]-H[1])+Math.hypot(M[0]-C[0],M[1]-C[1]),okTorso:Math.min(H[2],O[2])>.5,okMano:M[2]>.45&&M[0]>-.05&&M[0]<ar+.05&&M[1]<1.03}}
  // calibración: brazos sueltos durante unos cuadros
  calibrar(ms){const med=k=>{const a=ms.map(k).sort((x,y)=>x-y);return a[a.length>>1]};const largo=med(m=>m.M[1]-m.H[1]);const sw=med(m=>m.sw);this.cal={sw,tr:med(m=>m.tr),cx:med(m=>m.cx),largo:Math.max(largo,sw*1.05),hy:med(m=>m.H[1]),lat:med(m=>m.M[0]-m.H[0]),w0:this.cal?.w0||3.6};return this.cal}
  giro(m){const dx=(m.Q[0]-m.N[0])*(this.mano==='R'?1:-1),s=Math.max(.02,this.cal.sw*.23);return Math.min(m.Q[2],m.N[2])<.4?null:cl(dx/s,-1.2,1.2)}
  // devuelve {fase, x, ang, s(-1 atrás..1 adelante), listo, tiro?}
  cuadro(L,t,ar){const r={fase:this.fase,ok:false,tiro:null,x:this.ux||0,ang:this.ua||0,listo:false};let m=L?this.medir(L,ar):null;if(m&&!m.okTorso)m=null;this.m=m;
    if(!this.cal)return r;const c=this.cal;
    if(!m){if(!this.perdido)this.perdido=t;r.perdida=t-this.perdido;return this._sin(r,t)}
    r.ok=true;const esc=m.sw/c.sw,lar=c.largo*cl(esc,.7,1.4);
    const paso=this.tp?t-this.tp:33;this.tp=t;this.dtm=(this.dtm||33)*.8+Math.min(300,paso)*.2;const lento=this.dtm>85;const quieta=this.fase==='nada'||this.fase==='listo';
    if(quieta){const dx=-(m.cx-c.cx)/c.sw;this.ux=cl(this.fx.f(dx,t)*.42,-.46,.46);r.x=this.ux}
    if(!m.okMano){if(!this.perdido)this.perdido=t;r.perdida=t-this.perdido;return this._sin(r,t)}
    if(this.perdido)this.vuelta=t;this.perdido=0;
    const h=this.fh.f((m.M[1]-m.H[1])/lar,t);const H=this.hist;H.push({t,h,x:(m.M[0]-m.H[0])/m.sw,z:(m.M[3]-m.H[3])*ar,g:this.giro(m)});while(H.length&&t-H[0].t>1600)H.shift();
    let ia=H.length-1;while(ia>0&&t-H[ia].t<95)ia--;const a=H[ia],vh=H.length>2?(h-a.h)/Math.max(.02,(t-a.t)/1000):0;r.h=h;r.vh=vh;
    const arriba=h<(this.corto?.62:.72)&&h>-.25,abajo=h>(this.corto?.74:.86);
    if(this.fase==='nada'){if(arriba&&Math.abs(vh)<.9){if(!this.listoDesde)this.listoDesde=t;if(t-this.listoDesde>380)this._f('listo',t)}else this.listoDesde=0}
    else if(this.fase==='listo'){const hx=(m.M[0]-m.H[0])/m.sw*(1),n=this.mano==='R'?.32:-.32;if(Math.abs(vh)<1.1)this.ua=cl(this.fa.f(-(hx-n),t)*4.2,-3.2,3.2);r.ang=this.ua;
      if(abajo&&vh>.2||h>.93){this._f('baja',t);this.tb=t;this.maxh=h}else if(!arriba&&vh<.15&&t-this.t0>400&&h<.8&&h>.72){} else if(h<-.3)this._f('nada',t)}
    else if(this.fase==='baja'){this.maxh=Math.max(this.maxh,h);if(h>=this.maxh-.004)this.tb=t;
      const dz=H[H.length-1].z;if(h<this.maxh-(this.corto?.06:.07)){ // sale del punto más bajo: ¿hacia atrás o ya hacia adelante?
        const zb=H.reduce((p,q)=>Math.abs(q.t-this.tb)<Math.abs(p.t-this.tb)?q:p).z;if(this.corto||dz-zb<-.16*c.sw*3&&vh<-1.2)return this._tirar(r,this.tb,t,.55);this._f('atras',t);this.min=h;this.tm=t;this.zb=zb;this.adel=0}
      else if(t-this.t0>1500)this._f('nada',t)}
    else if(this.fase==='atras'){const z=H[H.length-1].z;if(this.zb!=null&&z-this.zb<-.13&&h<.8)this.adel++;if(this.adel>=3&&!this.corto){this._f('nada',t);r.fase='nada';return r}if(h<this.min){this.min=h;this.tm=t}if(this.min<this.maxh-.115&&(h>this.min+.05&&vh>.25||h>.9&&t-(this.vuelta||-9e9)<200)){this._f('vuelve',t);this.maxh=h;this.tb=t}else if(t-this.t0>1300+this.dtm*4)this._f('nada',t)}
    else if(this.fase==='vuelve'){if(this.maxh>(lento?.78:.84)&&this.min<.95&&h<this.maxh-(lento?.08:.035)&&h>=0-1)return this._tirar(r,this.tb,t,1);if(h<this.min-.015&&this.maxh<.97){this._f('atras',t);this.min=h;this.tm=t;r.fase='atras';r.s=this._s(h,t);return r}if(h>=this.maxh-.003){this.maxh=Math.max(h,this.maxh);this.tb=t}
      if(this.maxh>.84&&this.min<.95&&(h<this.maxh-.035||t-this.tb>140&&vh<-.05))return this._tirar(r,this.tb,t,1);if(t-this.t0>850+this.dtm*4)this._f('nada',t)}
    else if(this.fase==='sigue'){if(t-this.t0>1100)this._f('nada',t)}
    r.fase=this.fase;r.listo=this.fase==='listo';r.s=this._s(h,t);return r}
  _s(h,t){const a=Math.acos(cl(h,-.2,1));return this.fase==='baja'?a*.4:this.fase==='atras'?-Math.max(a,.15):this.fase==='vuelve'?-a:a}
  _f(f,t){this.fase=f;this.t0=t;if(f==='nada'){this.listoDesde=0}}
  _sin(r,t){ // mano tapada: el péndulo sigue por fase hasta 700 ms; después se cancela sin castigo
    if(this.fase==='baja'&&r.perdida>40){this._f('atras',t);this.min=.72;this.tm=t}
    if(['atras','vuelve','baja'].includes(this.fase)&&r.perdida>700){this._f('nada',t);r.cancelado=true}
    else if(this.fase==='listo'&&r.perdida>900)this._f('nada',t);else if(this.fase==='nada')this.listoDesde=0;r.fase=this.fase;r.s=this.fase==='atras'||this.fase==='vuelve'?-.8:0;r.oculta=true;return r}
  _tirar(r,tb,t,k){const c=this.cal,H=this.hist;let g=null,dg=0;const w=H.filter(q=>q.t>tb-170&&q.t<=tb+40&&q.g!=null);if(w.length>=3){g=w.slice(-3).reduce((a,q)=>a+q.g,0)/3;dg=(w[0].g-g)/Math.max(.05,(w[w.length-1].t-w[0].t)/1000)}
    let am=Math.acos(cl(this.min??.7,0,.985)),T=cl((tb-(this.tm||tb-350))/1000,.16,.9);if(k<1){am=.8;T=cl((tb-this.t0+180)/1000,.18,.8)}
    const om=(am+.35)/T;if(k===1){if(this.enCal||!c.w0)c.w0=cl(om,1.6,7);else c.w0+=.08*(cl(om,1.4,8)-c.w0)}
    const v=k<1?cl(7.2+(.45-T)*2.2,6.2,8.6):cl(7.7*Math.pow(om/(c.w0||3.6),.45),5.8,10.2);
    const eje=g==null?this.habito.eje:cl(40-g*36,4,72),rpm=g==null?this.habito.rpm:cl(170+Math.max(0,dg)*42+(1-g)*55,110,420);if(g!=null){this.habito.eje+=.3*(eje-this.habito.eje);this.habito.rpm+=.3*(rpm-this.habito.rpm)}
    const xb=H.reduce((p,q)=>Math.abs(q.t-tb)<Math.abs(p.t-tb)?q:p).x,x1=H[H.length-1].x,des=cl(-(x1-xb)*(t-tb>30?1:0),-.6,.6);
    r.tiro={v,rpm,eje,desvio:des,giroVisto:g!=null,om,amp:am,T,tb};this._f('sigue',t);r.fase='sigue';r.s=.5;this.min=1;return r}
}
