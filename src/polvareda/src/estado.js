import {wrap} from './mate.js'
export const CAMPOS=['x','y','z','yaw','pit','roll','ro','yo','cf','cr','hd','pre','spin','spinF','g0','gx','vel','trP','flipA','vx','vy','vz','wy','desliza','cai','rpm','nr','tAire','apoyo']
const ANG=new Set(['yaw','pit']),DIS=['aire','tr','causa','pred','p','s','d','hx','hz','rx','rz','fx','fy','fz','ux','uy','uz']
export const N=CAMPOS.length
export function sacar(m,o={}){for(const k of CAMPOS)o[k]=m[k];return o}
export function mezclar(a,m,t,o={}){for(const k of CAMPOS)o[k]=ANG.has(k)?a[k]+wrap(m[k]-a[k])*t:a[k]+(m[k]-a[k])*t;if(m.cai&&!a.cai||!m.cai&&a.cai||Math.abs(m.x-a.x)+Math.abs(m.z-a.z)>3)for(const k of CAMPOS)o[k]=m[k];for(const k of DIS)o[k]=m[k];return o}
export class Cinta{ // memoria circular para la repeticion
  constructor(n,cap){this.n=n;this.cap=cap;this.w=N+3;this.b=new Float32Array(n*cap*this.w);this.i=0;this.c=0;this.causa=[]}
  grabar(L){const o0=this.i*this.n*this.w;L.forEach((m,j)=>{let o=o0+j*this.w;for(const k of CAMPOS)this.b[o++]=m[k];this.b[o++]=m.aire;this.b[o++]=m.tr;this.b[o]=m.s});this.i=(this.i+1)%this.cap;this.c=Math.min(this.c+1,this.cap)}
  leer(j,f,o){f=Math.max(0,Math.min(this.c-1.001,f));const a=f|0,t=f-a,k0=(this.i-this.c+a+this.cap*2)%this.cap,k1=(k0+1)%this.cap,p=(k0*this.n+j)*this.w,q=(k1*this.n+j)*this.w,B=this.b;let sal=Math.abs(B[p]-B[q])+Math.abs(B[p+2]-B[q+2])>3;for(let i=0;i<N;i++){const x=B[p+i],y=B[q+i],k=CAMPOS[i];o[k]=sal?x:ANG.has(k)?x+wrap(y-x)*t:x+(y-x)*t}o.aire=B[p+N];o.tr=B[p+N+1];o.s=B[p+N+2];const c=Math.cos(o.yaw),s=Math.sin(o.yaw),cp=Math.cos(o.pit),sp=Math.sin(o.pit);o.hx=c;o.hz=s;o.rx=-s;o.rz=c;o.fx=c*cp;o.fy=sp;o.fz=s*cp;o.ux=-c*sp;o.uy=cp;o.uz=-s*sp;return o}
}
