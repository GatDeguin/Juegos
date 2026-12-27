// circuito: linea central, perfil de saltos y terreno completo (sin graficos)
import {clamp,mix,sstep,perlin,fbm} from './mate.js'
export const CEL=.2
// ---- piezas del perfil. s0 = donde empieza la rampa
const lomo=(s,p)=>{const t=(s-p.s)/p.up,lip=p.lip||1.7;if(t<=0)return 0;if(t<=1)return p.h*t**lip
  const e=s-p.s-p.up;if(e<=p.top){const m=p.gap?1-p.gap*Math.sin(clamp(e/p.top)*Math.PI)**.6:1;return p.h*m*(p.h2?mix(1,p.h2/p.h,e/p.top):1)}
  const q=(e-p.top)/p.down;if(q>=1)return 0;return(p.h2||p.h)*(1-sstep(0,1,q)*.55-q*.45)}
const olas=(s,p)=>{const t=(s-p.s)/p.L;return t>0&&t<p.n?p.h*Math.sin(t*Math.PI)**2:0}
export class Pista{
  constructor(def){
    this.def=def;this.w=def.w;const C=def.puntos,n=C.length,P=[]
    for(let i=0;i<n;i++){const g=j=>C[(j+n)%n],a=g(i-1),b=g(i),c=g(i+1),d=g(i+2)
      for(let k=0;k<60;k++){const t=k/60,f=j=>.5*(2*b[j]+(-a[j]+c[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(-a[j]+3*b[j]-3*c[j]+d[j])*t**3);P.push([f(0),-f(1)])}}
    // suavizado y remuestreo cada DS
    const D=[0];for(let i=1;i<=P.length;i++){const a=P[i-1],b=P[i%P.length];D.push(D[i-1]+Math.hypot(b[0]-a[0],b[1]-a[1]))}
    const L=D[P.length],N=this.N=Math.round(L/.5);this.L=L;this.ds=L/N
    this.x=new Float32Array(N);this.z=new Float32Array(N);let j=0
    for(let i=0;i<N;i++){const s=i*L/N;while(D[j+1]<s)j++;const t=(s-D[j])/(D[j+1]-D[j]),a=P[j],b=P[(j+1)%P.length];this.x[i]=mix(a[0],b[0],t);this.z[i]=mix(a[1],b[1],t)}
    this.tx=new Float32Array(N);this.tz=new Float32Array(N);this.k=new Float32Array(N);const a=new Float64Array(N)
    for(let i=0;i<N;i++){const p=(i+N-2)%N,q=(i+2)%N,dx=this.x[q]-this.x[p],dz=this.z[q]-this.z[p],l=Math.hypot(dx,dz);this.tx[i]=dx/l;this.tz[i]=dz/l;a[i]=Math.atan2(dz,dx)}
    const k0=new Float32Array(N);for(let i=0;i<N;i++){let d=a[(i+1)%N]-a[(i+N-1)%N];while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;k0[i]=d/(2*this.ds)}
    for(let i=0;i<N;i++){let s=0;for(let j=-9;j<=9;j++)s+=k0[(i+j+N)%N];this.k[i]=s/19} // curvatura + = hacia +z (derecha de la marcha)
    // perfil: relieve natural suavizado + piezas
    const g=new Float32Array(N);for(let i=0;i<N;i++)g[i]=this.base(this.x[i],this.z[i])
    this.nat=new Float32Array(N);const W=26;for(let i=0;i<N;i++){let s=0,t=0;for(let j=-W;j<=W;j++){const w=Math.cos(j/W*1.5);s+=w*g[(i+j+N)%N];t+=w}this.nat[i]=s/t}
    this.piezas=def.piezas
  }
  base(x,z){const d=this.def;return(fbm(x/46,z/46,3,d.semilla)*3.1+fbm(x/8,z/8,2,d.semilla+5)*.25)*d.relieve}
  perfil(s){const L=this.L;s=(s%L+L)%L;let h=0;for(const p of this.piezas)h+=p.t==='olas'?olas(s,p):p.t==='tajo'?0:lomo(s,p);return h}
  en(s,d=0){const N=this.N,f=((s/this.ds)%N+N)%N,i=f|0,j=(i+1)%N,t=f-i,x=mix(this.x[i],this.x[j],t),z=mix(this.z[i],this.z[j],t),tx=mix(this.tx[i],this.tx[j],t),tz=mix(this.tz[i],this.tz[j],t);return{x:x-tz*d,z:z+tx*d,tx,tz,k:this.k[i]}} // d + = derecha
  natural(s){const N=this.N,f=((s/this.ds)%N+N)%N,i=f|0;return mix(this.nat[i],this.nat[(i+1)%N],f-i)}
  // localiza cerca de un indice previo; devuelve s,d
  loc(x,z,o){const N=this.N;let i=o.i|0,b=(this.x[i]-x)**2+(this.z[i]-z)**2
    if(o.i<0||o.i===undefined){b=1e9;for(let q=0;q<N;q++){const e=(this.x[q]-x)**2+(this.z[q]-z)**2;if(e<b){b=e;i=q}}}
    else for(let m=1;m<40;m++){let mov=false;for(const q of[(i+1)%N,(i+N-1)%N,(i+3)%N,(i+N-3)%N]){const e=(this.x[q]-x)**2+(this.z[q]-z)**2;if(e<b){b=e;i=q;mov=true}}if(!mov)break}
    const rx=x-this.x[i],rz=z-this.z[i];o.i=i;o.s=i*this.ds+rx*this.tx[i]+rz*this.tz[i];o.d=-rx*this.tz[i]+rz*this.tx[i];o.k=this.k[i];o.tx=this.tx[i];o.tz=this.tz[i];return o}
}
function canadon(d){const c=d.canadon,S=d.semilla
  return(x,z)=>{const y=-z,L=y-(c.eje?c.eje*x:0);let q=Math.abs(L)-c.medio-c.onda*fbm(x/90,y/90,3,S)-7*Math.abs(fbm(x/19,y/19,3,S+7))-2.6*Math.abs(fbm(x/5.5,y/5.5,2,S+13))
    if(q<=0)return[0,0];const lado=L>0?c.izq:c.der,HH=c.alto*lado*(1+.35*fbm(x/140,y/140,2,S+19)),ta=clamp(q/c.talud)
    let h=ta**1.5*Math.min(HH,c.talud*.62);const cc=clamp((q-c.talud)/(Math.abs(HH)*.12+4)),st=5,f=cc*st,e=(Math.floor(f)+sstep(.35,1,f%1))/st
    h+=(cc*.45+e*.55)*Math.max(HH-c.talud*.62,0);if(cc>=1)h+=(1-Math.exp(-(q-c.talud)/90))*18*fbm(x/60,y/60,3,S+23)*lado
    return[h,sstep(.55,.95,ta)*clamp(HH/20)]}}
export class Terreno{
  constructor(pista){const d=pista.def;this.p=pista;this.W=d.mapa[0];this.D=d.mapa[1];this.nx=Math.round(this.W/CEL)+1;this.nz=Math.round(this.D/CEL)+1;this.x0=-this.W/2;this.z0=-this.D/2;this.can=d.canadon?canadon(d):null}
  // altura natural (sin pista) en cualquier punto
  lejos(x,z){const b=this.p.base(x,z);if(this.can){const c=this.can(x,z);return[b+c[0],c[1]]}
    return[b,0]}
  tajo(x,z){const t=this.p.tj;if(!t)return 0;const rx=x-t.x,rz=z-t.z,a=rx*t.tx+rz*t.tz,b=-rx*t.tz+rz*t.tx;if(a<-12||a>t.largo+12||b<t.b0-22||b>t.b1+22)return 0 // a: a lo largo, b: + derecha
    const r=clamp(Math.abs(b)/6-.6),e0=(2.2*fbm(b/14,3,2,77)+.8*fbm(a/3,b/3,2,5))*r,e1=(2.6*fbm(b/12,9,2,78)+.7*fbm(a/3,b/3,2,8))*r
    const A=sstep(-1.2,2.2,a+e0),B=sstep(t.largo-2.2,t.largo+1.2,a+e1),pr=sstep(t.b0-2,t.b0+7,b+2*fbm(a/9,1,2,31))*(1-sstep(t.b1-7,t.b1+2,b));return t.prof*Math.max(0,A-B)*pr}
  *generar(){
    const{nx,nz,x0,z0,p}=this,d=p.def,w=p.w/2,H=this.h=new Float32Array(nx*nz),K=this.mask=new Uint8Array(nx*nz*4)
    for(const q of p.piezas)if(q.t==='tajo'){const e=p.en(q.s);p.tj={x:e.x,z:e.z,tx:e.tx,tz:e.tz,s:q.s,largo:q.largo,prof:q.prof,b0:q.b0,b1:q.b1}}
    // 1 grilla gruesa de 1 m y ampliacion bicubica
    const R=5,cx=(nx-1)/R+5,cz=(nz-1)/R+5,C=new Float32Array(cx*cz),Q=new Float32Array(cx*cz)
    for(let j=0;j<cz;j++){for(let i=0;i<cx;i++){const e=this.lejos(x0+(i-2)*CEL*R,z0+(j-2)*CEL*R);C[j*cx+i]=e[0];Q[j*cx+i]=e[1]}if(j%24===0)yield .02+.28*j/cz}
    const B=[];for(let k=0;k<R;k++){const t=k/R;B.push([(1-t)**3/6,(3*t**3-6*t*t+4)/6,(-3*t**3+3*t*t+3*t+1)/6,t**3/6])}
    const T=new Float32Array(nx*cz),U=new Float32Array(nx*cz)
    for(let j=0;j<cz;j++)for(let i=0;i<nx;i++){const a=(i/R|0)+1,b=B[i%R],o=j*cx+a;T[j*nx+i]=C[o]*b[0]+C[o+1]*b[1]+C[o+2]*b[2]+C[o+3]*b[3];U[j*nx+i]=Q[o]*b[0]+Q[o+1]*b[1]+Q[o+2]*b[2]+Q[o+3]*b[3]}
    for(let j=0;j<nz;j++){const a=(j/R|0)+1,b=B[j%R];for(let i=0;i<nx;i++){const o=a*nx+i,n=j*nx+i;H[n]=T[o]*b[0]+T[o+nx]*b[1]+T[o+2*nx]*b[2]+T[o+3*nx]*b[3];K[n*4+1]=255*clamp(U[o]*b[0]+U[o+nx]*b[1]+U[o+2*nx]*b[2]+U[o+3*nx]*b[3])}if(j%400===0)yield .3+.1*j/nz}
    // 2 cercania a la pista
    const near=new Int32Array(nx*nz).fill(-1),dist=new Float32Array(nx*nz).fill(1e9),AL=15,r=Math.ceil(AL/CEL)
    for(let q=0;q<p.N;q++){const px=(p.x[q]-x0)/CEL,pz=(p.z[q]-z0)/CEL,i0=Math.max(0,Math.ceil(px-r)),i1=Math.min(nx-1,Math.floor(px+r)),j0=Math.max(0,Math.ceil(pz-r)),j1=Math.min(nz-1,Math.floor(pz+r))
      for(let j=j0;j<=j1;j++){const dz2=(j-pz)**2;let o=j*nx+i0;for(let i=i0;i<=i1;i++,o++){const e=(i-px)**2+dz2;if(e<dist[o]){dist[o]=e;near[o]=q}}}if(q%120===0)yield .4+.2*q/p.N}
    // 3 detalle
    const bk=d.peralte,ru=[[-.42,.085,.24],[-.12,.11,.26],[.07,.07,.2],[.31,.10,.26],[.55,.06,.22],[-.68,.05,.22]],perf=new Float32Array(p.N*5);for(let i=0;i<perf.length;i++)perf[i]=p.perfil(i*p.L/perf.length)
    const pf=s=>{const f=((s/p.L*perf.length)%perf.length+perf.length)%perf.length,i=f|0;return mix(perf[i],perf[(i+1)%perf.length],f-i)}
    this.s=new Float32Array(0)
    // Un texel cada 80 cm, separado del mapa físico de deformación.
    const ex=Math.ceil(nx/4),ez=Math.ceil(nz/4),phase=2*Math.PI*Math.round(p.L/19)/p.L
    const axis=this.trazo=new Uint8Array(ex*ez*4)
    for(let j=0;j<nz;j++){const z=z0+j*CEL;for(let i=0;i<nx;i++){const n=j*nx+i,q=near[n],x=x0+i*CEL;let h=H[n]
        if(q<0){h+=.05*Math.abs(perlin(x/.9,z/.9,71))*d.rugoso;H[n]=h;continue}
        const rx=x-p.x[q],rz=z-p.z[q],s=q*p.ds+rx*p.tx[q]+rz*p.tz[q],D=-rx*p.tz[q]+rz*p.tx[q],far=Math.sqrt(dist[n])*CEL,ad=far>Math.abs(D)+1.5?far:Math.abs(D),k=p.k[q],zt=p.natural(s)+pf(s)
        const ab=clamp(Math.abs(k)*24-.35)*bk,ban=clamp(D*-Math.sign(k)/w,0,1.3)**2.1*ab,ext=ab>0&&D*k<0,m=ext?1-sstep(w*mix(.95,1.25,clamp(ab)),w*mix(1.6,2.0,clamp(ab)),ad):1-sstep(w*.95,w*1.6,ad)
        if(m<=0){H[n]=h+.05*Math.abs(perlin(x/.9,z/.9,71))*d.rugoso;continue}
        if((i&3)===0&&(j&3)===0){
          const z=4*((j>>2)*ex+(i>>2)),a=phase*s,offset=Math.round((D+16)*2048)
          axis[z]=Math.round(127.5*(1+Math.cos(a)));axis[z+1]=Math.round(127.5*(1+Math.sin(a)))
          axis[z+2]=offset>>8;axis[z+3]=offset&255
        }
        const borde=d.lomo*Math.exp(-(((ad-w*1.13)/.55)**2))*(.6+.6*perlin(x/2.1,z/2.1,3))*(1-clamp(ab));let u=0
        for(let g=0;g<6;g++){const[o,dp,an]=ru[g],c=o*w+.55*perlin(s/9,g*3.7,21+g)+.18*perlin(s/2.6,g,31+g),e=(D-c)/an;if(e>-4&&e<4)u+=-dp*Math.exp(-e*e)*(.65+.5*perlin(s/5,g*2.2,41))+dp*.45*Math.exp(-(((Math.abs(e)-1.7)/.7)**2))}
        u=(u*d.surcos+.04*fbm(s/1.3,D/.8,2,51)*d.surcos)*m
        H[n]=mix(h,zt+ban,m)+borde+u+(1-m)*.05*Math.abs(perlin(x/.9,z/.9,71))*d.rugoso
        K[n*4]=255*sstep(0,.7,m);K[n*4+2]=clamp(-u*900,0,255);K[n*4+1]*=1-m
      }if(j%200===0)yield .6+.25*j/nz}
    // 4 garganta
    if(p.tj){const t=p.tj;for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const x=x0+i*CEL,z=z0+j*CEL,g=this.tajo(x,z);if(g>.01){const n=j*nx+i;H[n]-=g;const q=sstep(1.2,4,g);K[n*4+1]=Math.max(K[n*4+1],255*q);K[n*4]*=1-q}}}
    yield .9
    // 5 luz: sombra propia del sol y oclusion
    this.luz(d.sol);yield .97
  }
  luz(sol){const F=4,nx=this.lx=((this.nx-1)/F|0),nz=this.lz=((this.nz-1)/F|0),A=new Float32Array(nx*nz),H=this.h
    for(let j=0;j<nz;j++)for(let i=0;i<nx;i++)A[j*nx+i]=H[j*F*this.nx+i*F]
    const out=new Uint8Array(nx*nz*2),c=CEL*F,el=Math.tan(sol.alt*Math.PI/180),az=sol.az*Math.PI/180,dx=Math.cos(az),dz=-Math.sin(az)
    const pas=[1.5,2.4,3.4,4.6,6,8,10.5,13.5,17,21.5,27,34,43,54,68,86,108]
    for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const h=A[j*nx+i]+.12;let v=1
      for(const t of pas){const x=i+dx*t|0,z=j+dz*t|0;if(x<0||z<0||x>=nx||z>=nz)break;const o=A[z*nx+x]-h-t*c*el;v=Math.min(v,clamp(.5-o/(t*c*.035+.12)));if(v<=0)break}
      let oc=0;for(let q=0;q<8;q++){const a=q*.7854+.3,X=Math.cos(a),Z=Math.sin(a);let m=0;for(const t of[2,5,11,24]){const x=i+X*t|0,z=j+Z*t|0;if(x>=0&&z>=0&&x<nx&&z<nz)m=Math.max(m,(A[z*nx+x]-h)/(t*c))}oc+=m/Math.hypot(1,m)}
      out[(j*nx+i)*2]=255*v;out[(j*nx+i)*2+1]=255*clamp(1-oc/8*1.05)}
    this.lm=out}
  alt(x,z){let u=(x-this.x0)/CEL,v=(z-this.z0)/CEL;const nx=this.nx;if(u<0||v<0||u>=nx-1||v>=this.nz-1)return this.lejos(x,z)[0];const i=u|0,j=v|0;u-=i;v-=j;const o=j*nx+i,H=this.h;return(H[o]*(1-u)+H[o+1]*u)*(1-v)+(H[o+nx]*(1-u)+H[o+nx+1]*u)*v}
  normal(x,z,o,e=.35){const a=this.alt(x+e,z)-this.alt(x-e,z),b=this.alt(x,z+e)-this.alt(x,z-e),l=1/Math.hypot(a,2*e,b);o.x=-a*l;o.y=2*e*l;o.z=-b*l;return o}
  // hunde el suelo bajo una rueda; devuelve el rectangulo tocado
  marca(x,z,prof,ancho){const u=(x-this.x0)/CEL,v=(z-this.z0)/CEL,r=Math.ceil(ancho*2.2/CEL),i0=Math.round(u)-r,j0=Math.round(v)-r;if(i0<1||j0<1||i0+2*r>=this.nx||j0+2*r>=this.nz)return null
    for(let j=j0;j<=j0+2*r;j++)for(let i=i0;i<=i0+2*r;i++){const e=Math.hypot(i-u,j-v)*CEL/ancho,n=j*this.nx+i;if(this.mask[n*4]<40)continue;const g=Math.exp(-e*e),b=Math.exp(-(((e-1.6)/.5)**2));this.h[n]+=(-g+b*.35)*prof;const m=this.mask;m[n*4+2]=Math.min(255,m[n*4+2]+g*prof*2600);m[n*4+3]=Math.min(255,m[n*4+3]+g*prof*9000)}
    return[i0,j0,2*r+1]}
}
