// Pose del brazo a lo largo del tiro. p: 0 bola al pecho · .2 adelante · .4 abajo · .6 atrás · .93 suelta · 1.35 seguimiento
import * as T from 'three';
const V=(x,y,z)=>new T.Vector3(x,y,z),sm=(a,b,t)=>{t=Math.min(1,Math.max(0,(t-a)/(b-a)));return t*t*(3-2*t)};
const pch=(X,Y)=>{const n=X.length,h=[],d=[],m=[];for(let i=0;i<n-1;i++){h[i]=X[i+1]-X[i];d[i]=(Y[i+1]-Y[i])/h[i]}m[0]=d[0];m[n-1]=d[n-2];for(let i=1;i<n-1;i++)m[i]=d[i-1]*d[i]<=0?0:2*d[i-1]*d[i]/(d[i-1]+d[i]);return x=>{if(x<=X[0])return Y[0];if(x>=X[n-1])return Y[n-1];let i=0;while(x>X[i+1])i++;const t=(x-X[i])/h[i],a=t*t,b=a*t;return (2*b-3*a+1)*Y[i]+(b-2*a+t)*h[i]*m[i]+(-2*b+3*a)*Y[i+1]+(b-a)*h[i]*m[i+1]}};
const TH=pch([.12,.22,.4,.6,.8,.93,1.1,1.4],[34,50,0,-64,-6,15,74,108]),PASO=pch([0,.12,.24,.42,.62,.82,.96,1.2],[0,.03,.13,.36,.66,.88,.98,1]);
export const Y0=-3.7,Y1=-.40;
export function ojo(p,alto=1.66,estable=false){const w=PASO(p),ag=sm(.35,.95,p)*.38-sm(1.05,1.9,p)*.16;const y=estable?Y0+(Y1-Y0)*sm(0,.95,p):Y0+(Y1-Y0)*w;const bob=estable?0:Math.abs(Math.sin(w*Math.PI*4))*.018*(p<1?1:0);return V(0,y,alto-ag-bob)}
export function mirada(p,e,L=25){const k=sm(.18,.62,p),q=sm(.62,1.05,p),z=sm(1.1,1.9,p);const a=V(0,e.y+7.7,.60),b=V(.12,e.y+2.5,.44),c=V(.08,e.y+3.0,.12),d=V(0,9,.55);const o=a.lerp(b,k).lerp(c,q).lerp(d,z);return {o,lente:25+(18.6-25)*k+(22-18.6)*z}}
export function brazo(M,p,e,{chico=false,rol=0,suelta=0,agarre='bola',t=0,cansa=0}={}){ // e: ojo con x=0. Devuelve centro y giro de la bola
  const R=M.R,Cw=R.Cw[chico?'chica':'bola'],resp=Math.sin(t*1.5)*.004,tem=(Math.sin(t*7.1)+Math.sin(t*11.3))*.0006;
  const hom=V(.19,e.y-.03,e.z-.27),C0=chico?V(.17,e.y+.50,e.z-.14+resp):V(.185+tem,e.y+.50+tem,e.z-.205+resp);
  const G0=chico?R.orientar(V(-.28,.62,.70),V(-.80,.42,.10)):R.orientar(V(-.15,.75,.35),V(-.25,.3,1));const w0=C0.clone().sub(Cw.clone().applyQuaternion(G0));
  const b=1-sm(.02,.24,p),th=TH(p)*Math.PI/180,f=V(.015,Math.sin(th),-Math.cos(th)).normalize();const seg=sm(1.0,1.3,p);
  let n=V(-.12,Math.cos(th),Math.sin(th));n.applyAxisAngle(f,(-rol*sm(.72,.95,p))-seg*.5);
  const G1=R.orientar(f,n),L=R.largo*(.975-.10*seg),w1=hom.clone().addScaledVector(f,L);w1.x+=.05*sm(.3,.6,p)*(1-seg)-.03*seg;
  const w=w0.clone().lerp(w1,1-b),G=G0.clone().slerp(G1,1-b);const mez=suelta>0?{[agarre==='chica'?'chica':'bola']:1,abierta:Math.min(1,suelta*1.4)}:{[agarre==='chica'?'chica':'bola']:1};
  R.poner(w,G,V(.8,-.5,-1).lerp(V(.6,-1,-.3),1-b),hom,mez,.96);const C=w.clone().add(Cw.clone().applyQuaternion(G));
  // mano izquierda: acompaña y se abre para equilibrar
  const I=M.L,sal=sm(.10,.30,p),hi=V(-.19,e.y-.03,e.z-.27);if(chico||sal>=1){I.malla.visible=!chico&&p<.32}else I.malla.visible=true;
  if(I.malla.visible){const Gi=I.orientar(V(.10,.72,.66),V(.95,.05,.12)),wi=C0.clone().sub(I.Cw.bola.clone().applyQuaternion(Gi));const li=V(-.62,e.y+.10,e.z-.62);I.poner(wi.lerp(li,sal),Gi.slerp(I.orientar(V(-.6,.3,-.7),V(.3,.2,-.8)),sal),V(-1,-.6,-1),hi,sal<.5?{apoyo:1}:{suelta:1})}
  return {C,G,w}}
