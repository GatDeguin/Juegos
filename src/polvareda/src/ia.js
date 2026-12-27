// velocidad ideal por tramo y pilotos rivales. Usan la misma fisica que el jugador
import {clamp,mix,wrap,rng,perlin,sstep} from './mate.js'
import {entrada,G} from './fisica.js'
export function perfilVel(pista,ter){
  const N=Math.round(pista.L),v=new Float32Array(N),alt=s=>{const e=pista.en(s);return ter.alt(e.x,e.z)};pista.saltos=[]
  for(let i=0;i<N;i++){const k=Math.max(Math.abs(pista.en(i).k),1e-3),bk=clamp(k*24-.35)*(pista.def.peralte||0);v[i]=Math.min(25,Math.sqrt((8.4+3.0*bk)*pista.def.mu/k))}
  for(const p of pista.piezas)if(p.t==='lomo'&&p.h>1.1){const l=p.s+p.up,hl=alt(l)+.0,th=Math.atan2(alt(l-.1)-alt(l-1.7),1.6);let best=1e9,vb=10
    const fin=p.top+p.down*.42;for(let q=5;q<26;q+=.2){const vx=q*Math.cos(th*.93),vy=q*Math.sin(th*.93);let t=0,x=0;for(;t<5;t+=.02){x=vx*t;const y=hl+vy*t-G/2*t*t;if(x>1.5&&y<alt(l+x))break}const e=Math.abs(x-fin);if(e<best){best=e;vb=q}}
    p.vi=vb;p.th=th;pista.saltos.push({s:p.s,lip:l,vi:vb,fin:l+fin,n:p.n,p});for(let s=p.s-2;s<l;s++){const i=((s|0)%N+N)%N;v[i]=Math.min(v[i],vb)}for(let s=l;s<l+fin;s++){const i=((s|0)%N+N)%N;v[i]=Math.max(v[i],vb)}}
  for(const p of pista.piezas)if(p.t==='olas'){p.vi=p.vi||13.5;for(let s=p.s-1;s<p.s+p.n*p.L;s++)v[((s|0)%N+N)%N]=Math.min(v[((s|0)%N+N)%N],p.vi)}
  for(let r=0;r<2;r++)for(let i=N-1;i>=0;i--){const j=(i+1)%N;v[i]=Math.min(v[i],Math.sqrt(v[j]**2+2*6.2))}
  pista.vel=v;return v}
export const velEn=(p,s)=>{const N=p.vel.length;s=((s%N)+N)%N;const i=s|0;return mix(p.vel[i],p.vel[(i+1)%N],s-i)}
export const RIVALES=[
 {id:'r1',n:'Quiroga',num:7,hab:.93,riesgo:.5,larga:.98,fatiga:.05,truco:.1,agr:.4},{id:'r2',n:'Lucero',num:23,hab:.955,riesgo:.85,larga:.8,fatiga:.01,truco:.75,agr:.3},{id:'r3',n:'Agüero',num:88,hab:.94,riesgo:.65,larga:.88,fatiga:.02,truco:.1,agr:.95},
 {id:'r4',n:'Paz',num:12,hab:.90,riesgo:.35,larga:.75,fatiga:.02,truco:.15,agr:.3},{id:'r5',n:'Molina',num:55,hab:.885,riesgo:.6,larga:.9,fatiga:.04,truco:.3,agr:.5},{id:'r6',n:'Sosa',num:3,hab:.87,riesgo:.3,larga:.6,fatiga:.02,truco:.05,agr:.2}]
export class Piloto{
  constructor(m,per,dif,sem){this.m=m;this.q=per;this.dif=dif;this.r=rng(sem);this.i=entrada();this.lin=this.obj=this.cajon=m.d;this.t=0;this.err=0;this.errT=0;this.lin0=.44*m.d;m.op.asist=1;m.op.linea=m.d;this.hum=0;this.salto=null}
  paso(dt,todos,frac){const m=this.m,q=this.q,p=m.p,i=this.i;this.t+=dt;if(m.cai){i.gas=i.freno=0;i.truco=i.flip=i.comp=0;return i}
    // decision de linea cada ~0,3 s con reaccion humana
    this.errT-=dt;if(this.errT<=0){this.errT=.25+this.r()*.35;const e=p.en(m.s+10),lado=-Math.sign(e.k)*Math.min(1,Math.abs(e.k)*14),W=p.w*.5-1.1;let o=this.lin0+lado*W*(.27+.15*q.agr);const s=m.s
        // La primera recta conserva el cajón. Luego elegir un hueco
        // según solape previsto, sin cambiar de lado ante cada vecino.
        const salir=sstep(13,39,s),base=m.d*.15+o*.85
        let costo=Infinity,elegida=this.lin
        for(let k=-6;k<=6;k++){
          const d=W*k/6
          let c=(d-base)**2*.36+(d-this.lin)**2*.44
          for(const b of todos)if(b!==m&&!b.cai){
            const ds=b.s-s,flanco=Math.abs(b.d-d)
            if(ds< -4||ds>15||flanco>2.4)continue
            const dp=ds+(b.vel-m.vel)*.45
            c+=Math.max(0,1.7-flanco)**2*(1-sstep(2,12,Math.min(Math.abs(dp),Math.abs(ds))))*6
          }
          if(c<costo){costo=c;elegida=d}
        }
        this.obj=mix(this.cajon,elegida,salir);this.hum=(this.r()-.5)*2;if(this.r()<.06)this.lin0=(this.r()-.5)*2.4
        const j=p.tj;if(j){const L=p.L,u=(m.s%L+L)%L,d=j.s-u;if(d>30&&d<75&&!this.dec){this.dec=1;this.desvio=this.r()>.55+.45*q.riesgo}if(d<0&&d>-60||d>120)this.dec=0;if(d<=0&&d>-45||d>80)if(!(u>j.s-46&&u<j.s+j.largo+22))this.desvio=false;if(this.desvio&&u>j.s-44&&u<j.s+j.largo+12)this.obj=-14}}
    this.lin+=clamp(this.obj-this.lin,-dt*4.2,dt*4.2);m.op.linea=this.lin
    const hab=q.hab*this.dif*(1-q.fatiga*frac)*(1+.018*perlin(m.s/70,q.num,3)),ade=4+m.vel*.22;let vt=velEn(p,m.s+ade)
    // los saltos exigen precision: se apunta a la velocidad ideal con error propio
    let sal=null;for(const a of p.saltos){const L=p.L,d=((a.lip-m.s)%L+L)%L;if(d<34){sal=a;break}}
    if(sal&&!this.desvio){if(this.salto!==sal){this.salto=sal;this.ev=(this.r()-.5)*(1.3-hab)*3.2}vt=Math.min(vt,sal.vi*(.985+.02*this.dif)+this.ev)}else{vt*=mix(.8,1.0,hab);if(this.desvio)vt=Math.min(vt,11)}
    if(!sal)this.salto=null
    if(!m.aire)for(const b of todos)if(b!==m&&!b.cai){
      const ds=b.s-m.s
      if(ds>0&&ds<7&&Math.abs(m.d-b.d)<1.05&&Math.abs(m.y-b.y)<1.32){
        vt=Math.min(vt,Math.max(2,b.vel+(ds-2.7)*1.7))
      }
    }
    i.gas=clamp((vt-m.vel)*.9+.35);i.freno=m.vel>vt+1.1?clamp((m.vel-vt-1.1)*.28):0;i.giro=0
    if(m.aire){i.gas=.3;i.freno=0;const r=m.pred?m.pred.t:0;if(m.tAire<.12)this.tr=this.r()<q.truco*.55&&r>1.05?1+(this.r()*4|0):0,this.wh=this.r()<q.truco?(this.r()-.5)*1.5:0;i.truco=this.tr&&r>.5?this.tr:0;i.whip=r>.5?this.wh:0;i.lean=0}else{i.truco=0;i.whip=0}
    i.comp=0;return i}
}
export {choques} from './peloton.js'

// ayuda de gas para el jugador: 0 nada, 1 dosifica en saltos y curvas
export function ayudaGas(m,i,niv){if(!niv||m.aire||m.cai)return;const v=velEn(m.p,m.s+4+m.vel*.22),q=v+(1-niv)*3+.15;if(m.vel>q){i.gas=Math.min(i.gas,clamp(.35+(q-m.vel)*.9));if(m.vel>q+1)i.freno=Math.max(i.freno,clamp((m.vel-q-1)*.26)*niv)}}
