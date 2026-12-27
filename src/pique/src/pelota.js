// Física de pelota, aro, tablero, piso, manos y red. Paso fijo de 240 Hz.
import * as THREE from 'three'
import {A,vista,V,add,sub,mul,mad,dot,cross,len,nrm,clamp,rng,mm,rot,I3,fromvec} from './util.js'
export const R=.1205,G=9.81,H=1/240,ARO=.2381,TUBO=.0095,ALTO=3.05
const DRAG=.0221,MAG=.0053
export class Pelota{
 constructor(){this.p=V(-4,0,1);this.v=V();this.w=V();this.R=I3();this.libre=false;this.col=[];this.ev=[];this.e=.82;this.tab={x:.388,t:.035,e:.62};this.toques=0;this.charco=null;this.acum=0;this.pp=this.p.slice();this.gol=0}
 suelta(p,v,w,quien){this.p=p.slice();this.v=v.slice();this.w=w.slice();this.libre=true;this.quien=quien;this.toques=0;this.tocoTablero=false;this.gol=0;this.desdeAbajo=this.desvio=this.rozoRed=false;this.t=0;this.tapada=false;this.ultimoPique=0;this.maxz=p[2];this.piques=0}
 golpe(n,pen,e,mu,vs=null,tag='',k=1){this.p=mad(this.p,n,pen);const rel=vs?sub(this.v,vs):this.v,vn=dot(rel,n);if(vn>=0)return 0
  const jn=-(1+(-vn<.35?0:e))*vn*k;this.v=mad(this.v,n,jn);const cv=cross(this.w,mul(n,-R)),u=add(mad(rel,n,-vn),cv),l=len(u);if(l>1e-5){const jt=Math.min(mu*jn,l*.4),d=mul(u,-1/l);this.v=mad(this.v,d,jt);this.w=add(this.w,mul(cross(mul(n,-R),d),jt*1.5/(R*R)))}
  if(-vn>.25)this.ev.push({tag,f:-vn,p:mad(this.p,n,-R)});return -vn}
 paso(){const v=this.v,s=len(v),a=mul(v,-DRAG*s),m=cross(this.w,v);this.pz=this.p[2];this.v=[v[0]+(a[0]+m[0]*MAG)*H,v[1]+(a[1]+m[1]*MAG)*H,v[2]+(a[2]+m[2]*MAG-G)*H];this.p=mad(this.p,this.v,H);this.t+=H;let p=this.p;if(p[2]>this.maxz)this.maxz=p[2]
  // aro: distancia al círculo
  if(Math.abs(p[2]-ALTO)<.16){const h=Math.hypot(p[0],p[1]);if(h>1e-4&&Math.abs(h-ARO)<.16){const q=[p[0]/h*ARO,p[1]/h*ARO,ALTO-.004],d=sub(p,q),l=len(d);if(l<R+TUBO){const f=this.golpe(mul(d,1/l),R+TUBO-l,.52,.45,null,'aro');if(f>.25){this.toques++;this.vib=Math.min(1,f/5)}}}
   const c=[clamp(p[0],.29,.40),clamp(p[1],-.095,.095),clamp(p[2],2.965,3.06)],d=sub(p,c),l=len(d);if(l<R&&l>1e-5){this.golpe(mul(d,1/l),R-l,.5,.4,null,'aro');this.toques++}}
  // tablero
  const T=this.tab;{const c=[clamp(p[0],T.x,T.x+T.t),clamp(p[1],-.915,.915),clamp(p[2],2.90,3.97)],d=sub(p,c),l=len(d);if(l<R&&l>1e-6){if(this.golpe(mul(d,1/l),R-l,T.e,.5,null,'tablero')>.25)this.tocoTablero=true}else if(l<=1e-6){this.p[0]=T.x-R;this.v[0]=-Math.abs(this.v[0])*T.e}}
  // manos y cuerpos
  if(this.t>.05)for(const c of this.col){if(c.duenio===this.quien&&this.t<.35)continue;const d=sub(p,c.p),l=len(d),r=R+c.r;if(l<r&&l>1e-5){const f=this.golpe(mul(d,1/l),r-l,c.mano?.25:.35,.5,c.v||V(),c.mano?'mano':'cuerpo');if(c.mano&&f>.5&&!this.desvio&&!this.tapada&&this.t<.6&&c.duenio!==this.quien){this.tapada=c.duenio;this.ev.push({tag:'tapa',f,p:p.slice(),de:c.duenio})}}}
  // La red es abierta. Una entrada de abajo puede levantar la malla,
  // pero no dar dos puntos si la pelota vuelve a caer por el mismo lugar.
  p=this.p
  const radio=Math.hypot(p[0],p[1]),altura=ALTO-p[2]
  if(this.v[2]>0&&altura>0&&altura<.56&&radio<ARO+R){
   const r=radioRed(clamp((altura-.012)/.43))
   const borde=Math.max(0,altura-.442)
   const contacto=clamp(1-Math.hypot(radio-r,borde)/(R+.008))
   if(contacto>0){
    const fuerza=contacto*this.v[2]
    if(!this.rozoRed&&fuerza>.6){
     this.rozoRed=true;this.ev.push({tag:'red',p:p.slice(),f:fuerza})
    }
    if(radio>.001){
     const k=Math.sign(radio-r)*fuerza*1.9*H/radio
     this.v[0]+=p[0]*k;this.v[1]+=p[1]*k
    }
    this.v[2]*=Math.exp(-3.1*H*contacto)
   }
  }
  if(this.pz<ALTO&&p[2]>=ALTO&&radio<ARO-R-TUBO+.001)this.desdeAbajo=true
  // Entrada normal por arriba. La red frena de costado y deja caer.
  const h=Math.hypot(p[0],p[1]);if(h<.21&&p[2]<3.02&&p[2]>2.62&&this.v[2]<0){const k=Math.exp(-7*H);this.v[0]*=k;this.v[1]*=k;this.v[2]*=Math.exp(-3.4*H);if(h>.13){this.v[0]-=p[0]*14*H;this.v[1]-=p[1]*14*H}this.enRed=true}else this.enRed=false
  if(!this.desvio&&!this.desdeAbajo&&this.pz>=ALTO&&p[2]<ALTO&&h<ARO-.02&&this.v[2]<0)this.gol=1;if(this.gol==1&&p[2]<2.80){if(h<.26){this.gol=2;this.ev.push({tag:'gol',limpia:this.toques==0&&!this.tocoTablero,f:len(this.v),p:p.slice()})}else this.gol=0}
  if(p[2]<R){const m=this.charco?.(p[0],p[1])||0,f=this.golpe([0,0,1],R-p[2],this.e*(1-.35*m),.55*(1-.6*m),null,'piso');if(f>.25){this.piques++;this.ultimoPique=this.t;this.agua=m}}
  this.w=mul(this.w,Math.exp(-.12*H));const g=len(this.w)*H;if(g>1e-6)this.R=mm(fromvec(mul(this.w,H)),this.R)}
 avanza(dt,cada){this.acum+=dt;let n=0;while(this.acum>=H&&n<60){this.pp=this.p.slice();if(this.libre)this.paso();cada?.(H);this.acum-=H;n++}if(n>=60)this.acum=0}
 vis(){const k=this.libre?this.acum/H:1;return this.libre?[this.pp[0]+(this.p[0]-this.pp[0])*k,this.pp[1]+(this.p[1]-this.pp[1])*k,this.pp[2]+(this.p[2]-this.pp[2])*k]:this.p}
}
// velocidad de salida para que el centro cruce el aro en `obj` con ángulo `th`; corrige arrastre y efecto
export function tiro(p,obj,th,giro=3){const dx=obj[0]-p[0],dy=obj[1]-p[1],D=Math.max(.12,Math.hypot(dx,dy)),dz=obj[2]-p[2];let t=Math.min(1.45,Math.max(th,Math.atan2(dz,D)+.22));const u=[dx/D,dy/D];const w0=[-u[1]*-1*0,0,0];let s=Math.sqrt(G*D*D/(2*Math.cos(t)**2*Math.max(.02,D*Math.tan(t)-dz)));const om=giro*6.2832,w=[u[1]*om,-u[0]*om,0]
 for(let k=0;k<7;k++){let q=[0,p[2]],v=[Math.cos(t)*s,Math.sin(t)*s],pr=q;for(let i=0;i<1200;i++){const l=Math.hypot(v[0],v[1]);/* w x v en el plano: efecto hacia atrás sustenta */v=[v[0]-(DRAG*l*v[0]+MAG*om*v[1])*H,v[1]-(DRAG*l*v[1]-MAG*om*v[0]+G)*H];pr=q;q=[q[0]+v[0]*H,q[1]+v[1]*H];if(v[1]<0&&q[1]<obj[2])break}const x=pr[0]+(q[0]-pr[0])*clamp((pr[1]-obj[2])/((pr[1]-q[1])||1e-6)),er=D-x;s+=er*s/(2*D)*.95;if(Math.abs(er)<.001)break}
 return{v:[u[0]*Math.cos(t)*s,u[1]*Math.cos(t)*s,Math.sin(t)*s],w,th:t,s}}
// ---------- red
const radioRed=u=>ARO*(1-.42*Math.min(1,u*1.25)**.8)
export class Red{
 constructor(c,vivo){this.n=12;this.f=8;this.c=c;this.P=[];this.Q=[];this.L=.43;const r=radioRed;for(let i=0;i<this.f;i++){const u=i/(this.f-1);for(let j=0;j<12;j++){const a=6.2832*(j+.5*(i%2))/12,q=[r(u)*Math.cos(a),r(u)*Math.sin(a),-.012-this.L*u];this.P.push(q);this.Q.push(q.slice())}}this.C=[];for(let i=0;i<this.f-1;i++)for(let j=0;j<12;j++)for(const jj of i%2?[j,(j+1)%12]:[j,(j+11)%12]){const a=i*12+j,b=(i+1)*12+jj;this.C.push([a,b,len(sub(this.P[a],this.P[b]))*1.015])}
  this.base=this.P.map(p=>p.slice());const g=new THREE.InstancedBufferGeometry(),cy=new THREE.CylinderGeometry(1,1,1,6,1,true);g.index=cy.index;g.setAttribute('position',cy.attributes.position);g.setAttribute('normal',cy.attributes.normal);const m=this.C.length;this.a=new THREE.InstancedBufferAttribute(new Float32Array(m*3),3);this.b=new THREE.InstancedBufferAttribute(new Float32Array(m*3),3);g.setAttribute('ia',this.a);g.setAttribute('ib',this.b);g.instanceCount=m
  const mt=new THREE.MeshStandardMaterial({color:'#e4ddcc',roughness:.9});mt.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 ia,ib;').replace('#include <beginnormal_vertex>','vec3 dd=normalize(ib-ia),uu=normalize(cross(dd,abs(dd.z)<.9?vec3(0,0,1):vec3(1,0,0))),ww=cross(dd,uu);vec3 objectNormal=uu*normal.x+ww*normal.z;').replace('#include <begin_vertex>','float gr=.0032+.0022*pow(abs(position.y)*2.,6.);vec3 transformed=mix(ia,ib,position.y+.5)+(uu*position.x+ww*position.z)*gr;')};mt.customProgramCacheKey=()=>'red';this.m=new THREE.Mesh(g,mt);this.m.frustumCulled=false;this.m.castShadow=true;this.m.position.set(c[0],c[1],ALTO);const dm=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});dm.onBeforeCompile=mt.onBeforeCompile;dm.customProgramCacheKey=()=>'redd';this.m.customDepthMaterial=dm;this.m.castShadow=false;this.quieta=0;this.sube()}
 sube(n){
  if(n){
   this.C.forEach(([a,b],i)=>{
    for(let k=0;k<3;k++){
     this.a.array[i*3+k]=n[a*3+k];this.b.array[i*3+k]=n[b*3+k]
    }
   })
   this.a.needsUpdate=this.b.needsUpdate=true
   return
  }
  this.C.forEach(([a,b],i)=>{this.a.array.set(this.P[a],i*3);this.b.array.set(this.P[b],i*3)});this.a.needsUpdate=this.b.needsUpdate=true}
 paso(h,pel){const P=this.P,Q=this.Q;let b=null;if(pel){b=sub(pel.p,[this.c[0],this.c[1],ALTO]);if(len(b)>.75)b=null}if(b)this.quieta=0;else if((this.quieta+=h)>3)return;const dmp=Math.exp(-3.2*h);for(let i=12;i<P.length;i++){const p=P[i],q=Q[i];for(let k=0;k<3;k++){const v=(p[k]-q[k])*dmp;q[k]=p[k];p[k]+=v+(k==2?-9.8*h*h:0)}/* rigidez de la trama */for(let k=0;k<2;k++)p[k]+=(this.base[i][k]-p[k])*.010}
  for(let it=0;it<4;it++){for(const [a,c,L] of this.C){const A_=P[a],B=P[c],d=sub(B,A_),l=len(d)||1e-6,wa=a<12?0:.5,wb=wa?.5:1,k=(l-L)/l*(l>L?1:.25);for(let j=0;j<3;j++){A_[j]+=d[j]*k*wa;B[j]-=d[j]*k*wb}}if(b)for(let i=12;i<P.length;i++){const d=sub(P[i],b),l=len(d),r=R+.008;if(l<r&&l>1e-5){const k=(r-l)/l;for(let j=0;j<3;j++)P[i][j]+=d[j]*k}}}}
}
// La válvula y el sello van sobre el cuero de la pelota. Las costuras del
// mapa de normales continúan cruzando el ecuador sin cambiar sus tangentes.
function sellar(tc){
 if(tc.userData.sello)return
 const c=document.createElement('canvas')
 c.width=2048;c.height=1024
 const x=c.getContext('2d')
 x.drawImage(tc.image,0,0,c.width,c.height)
 x.translate(0,c.height);x.scale(1,-1)
 x.fillStyle='#201411';x.textAlign='center';x.textBaseline='middle'
 for(const u of [0,1024,2048]){
  x.save();x.translate(u,512)
  x.globalAlpha=.83;x.font='900 101px BS'
  x.transform(1,0,-.14,1,0,0)
  x.fillText('PIQUE',-11,-104)
  x.fillRect(-125,-49,250,4)
  x.font='700 19px BS';x.fillText('S E R I E   D E   C O M P E T I C I Ó N',0,-30)
  x.restore()
  x.save();x.translate(u,590)
  x.strokeStyle='#201511';x.lineWidth=3
  x.beginPath();x.arc(0,0,36,0,Math.PI*2);x.stroke()
  x.beginPath();x.arc(0,0,29,0,Math.PI*2);x.stroke()
  x.font='900 44px BS';x.fillText('7',0,0)
  x.font='700 19px BS';x.fillText('76 CM',-86,0);x.fillText('620 G',86,0)
  x.restore()
 }
 const aro=x.createRadialGradient(876,604,1,876,604,18)
 for(const [f,v] of [[0,'#000'],[.17,'#160d08'],[.33,'#744632'],[.43,'#30201a'],[.78,'#180e0b'],[.86,'#55321a'],[1,'#41291e00']])aro.addColorStop(f,v)
 x.fillStyle=aro;x.fillRect(855,583,43,43)
 tc.image=c;tc.userData.sello=true;tc.needsUpdate=true
}

const manos=Array.from({length:12},()=>new THREE.Vector3(0,0,-10))
export function contacto(a,grabado){
 if(grabado){grabado.forEach((p,i)=>manos[i].fromArray(p));return}
 let i=0
 for(const lado of ['L','R']){
  for(let j=1;j<=5;j++)manos[i++].fromArray(a.r.tip(lado,j))
  manos[i++].fromArray(a.palma(lado))
 }
}

export function mallaPelota(tc,tn){const g=new THREE.BufferGeometry(),p=vista('pelota','p').slice(),n=new Float32Array(p.length);for(let i=0;i<p.length;i++)n[i]=p[i]/R;g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('normal',new THREE.BufferAttribute(n,3));g.setAttribute('uv',new THREE.BufferAttribute(vista('pelota','u').slice(),2));g.setIndex(new THREE.BufferAttribute(vista('pelota','i').slice(),1));const m=new THREE.Mesh(g,new THREE.MeshPhysicalMaterial({map:tc,normalMap:tn,roughness:.52,normalScale:new THREE.Vector2(1.1,1.1),specularIntensity:.8}));// Grano de goma, unido a los paneles. El filtrado retira las celdas subpíxel.
 const leather=m.material
 sellar(tc)
 leather.map.anisotropy=8
 leather.normalMap.anisotropy=8
 leather.customProgramCacheKey=()=> 'pique-baloncesto'
 leather.onBeforeCompile=shader=>{
   shader.uniforms.uDedos={value:manos}
   shader.vertexShader='varying vec3 vPosicion;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    vPosicion=(modelMatrix*vec4(position,1.)).xyz;
   `)
   shader.fragmentShader='varying vec3 vPosicion;uniform vec3 uDedos[12];\n'+shader.fragmentShader
   shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
    vec2 cell=vMapUv*vec2(168.,86.);
    cell.x+=.5*mod(floor(cell.y),2.);
    float scale=1.-smoothstep(.28,.96,length(fwidth(vMapUv)*vec2(168.,86.)));
    vec2 radial=fract(cell)-.5;
    float grain=(1.-smoothstep(.24,.47,length(radial)))*scale;
    float channel=1.-smoothstep(.014,.075,diffuseColor.r);
    diffuseColor.rgb*=1.-.22*scale+.34*grain;
    float roughnessFactor=.60-.21*grain+.17*channel;
    // Las yemas y la palma se evalúan donde las dibuja el esqueleto.
    // Al soltar la pelota la oclusión desaparece con la separación.
    float occl=0.;
    for(int k=0;k<12;k++){
     float dist=length(uDedos[k]-vPosicion);
     float s=(k==5||k==11)?.029:.009;
     occl=max(occl,1.-smoothstep(s*.60,s*2.15+.014,dist));
    }
    diffuseColor.rgb*=mix(vec3(1.),vec3(.42,.29,.28),occl);
   `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    normal=normalize(normal-.31*grain*(1.-channel)*(tbn*vec3(radial,0.)));
   `)
 }
 m.castShadow=m.receiveShadow=true;m.matrixAutoUpdate=false;return m}
export function ponPelota(m,p,R_,ap){const e=m.matrix.elements,s=ap||0,z=1-s,x=1+s*.4;e[0]=R_[0]*x;e[1]=R_[3]*x;e[2]=R_[6]*z;e[4]=R_[1]*x;e[5]=R_[4]*x;e[6]=R_[7]*z;e[8]=R_[2]*x;e[9]=R_[5]*x;e[10]=R_[8]*z;e[12]=p[0];e[13]=p[1];e[14]=p[2]-s*R;m.matrixWorldNeedsUpdate=true}
export const arco=(p,z=ALTO)=>{const D=Math.hypot(p[0],p[1]);return Math.atan(1.03+2*(z-p[2])/Math.max(.9,D))}
