// utilidades numericas y ruido
export const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x
export const mix=(a,b,t)=>a+(b-a)*t
export const sstep=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)}
export const damp=(a,b,k,dt)=>b+(a-b)*Math.exp(-k*dt)
export const wrap=a=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a}
export function rng(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const GX=new Float32Array(256),GY=new Float32Array(256),P=new Uint8Array(1024)
{const r=rng(77);for(let i=0;i<256;i++){const a=r()*6.2831853;GX[i]=Math.cos(a);GY[i]=Math.sin(a)}
 const p=[...Array(256).keys()];for(let i=255;i>0;i--){const j=r()*(i+1)|0;[p[i],p[j]]=[p[j],p[i]]}for(let i=0;i<1024;i++)P[i]=p[i&255]}
export function perlin(x,y,s=0){
  const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,u=fx*fx*fx*(fx*(fx*6-15)+10),v=fy*fy*fy*(fy*(fy*6-15)+10)
  const X=ix+s*17&255,Y=iy+s*31&255,a=P[X]+Y,b=P[X+1]+Y,g0=P[a],g1=P[b],g2=P[a+1],g3=P[b+1]
  const n0=GX[g0]*fx+GY[g0]*fy,n1=GX[g1]*(fx-1)+GY[g1]*fy,n2=GX[g2]*fx+GY[g2]*(fy-1),n3=GX[g3]*(fx-1)+GY[g3]*(fy-1)
  const a0=n0+(n1-n0)*u;return(a0+(n2+(n3-n2)*u-a0)*v)*1.41
}
export function fbm(x,y,o=4,s=0){let r=0,a=1;for(let i=0;i<o;i++){r+=a*perlin(x,y,s+i*3);x=x*2.03+3.1;y=y*2.03-1.7;a*=.5}return r}
