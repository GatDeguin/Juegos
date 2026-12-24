// Esqueleto procedural: IK analítica de dos huesos, torsión repartida, dedos con agarre precalculado, pasos con apoyo.
import * as THREE from 'three'
import {A,vista,I3,mm,mv,tr,rot,rotvec,fromvec,frame,between,nrm,add,sub,mul,mad,dot,cross,len,lerp,clamp,mix,Spring,V,smooth,rng} from './util.js'
export class Rig{
 constructor(sk){Object.assign(this,{N:sk.names,par:sk.parents,h:sk.h,t:sk.t,eye:sk.eye,H:sk.H,g:sk.grip});this.n=this.N.length;this.ix={};this.N.forEach((b,i)=>this.ix[b]=i)
  this.L=this.N.map(I3);this.R=this.N.map(I3);this.P=this.N.map(()=>V());this.root=V();this.off=this.h.map((p,i)=>this.par[i]<0?p:sub(p,this.h[this.par[i]]))
  this.palm={};this.flex={};for(const s of 'LR'){const k=s=='L'?1:-1,H=b=>this.h[this.ix[b+'.'+s]];this.palm[s]=mul(nrm(cross(sub(H('finger5-1'),H('wrist')),sub(H('finger2-1'),H('wrist')))),k)
   this.flex[s]=[1,2,3,4,5].map(f=>{const a=H(`finger${f}-1`),d=nrm(sub(this.t[this.ix[`finger${f}-3.${s}`]],a));let p=this.palm[s];if(f==1){const q=nrm(sub(mul(add(H('finger3-1'),H('finger5-1')),.5),a));p=nrm(add(mul(p,.75),mul(q,.65)))}return nrm(cross(d,p))})
   this['Lh'+s]=len(sub(H('finger3-1'),H('wrist')))}
  this.hidden=false;this.m=new Float32Array(this.n*16)}
 fk(from=0){for(let i=from;i<this.n;i++){const p=this.par[i];if(p<0){this.R[i]=this.L[i];this.P[i]=add(this.h[i],this.root)}else{this.R[i]=mm(this.R[p],this.L[i]);this.P[i]=add(this.P[p],mv(this.R[p],this.off[i]))}}}
 sw(b,R){const i=this.ix[b],p=this.par[i];this.L[i]=p<0?R:mm(tr(this.R[p]),R);this.fk(i)}
 p(b){return this.P[this.ix[b]]} r(b){return this.R[this.ix[b]]}
 eyes(){const i=this.ix.head;return add(this.P[i],mv(this.R[i],sub(this.eye,this.h[i])))}
 tip(s,f){const i=this.ix[`finger${f}-3.${s}`];return add(this.P[i],mv(this.R[i],sub(this.t[i],this.h[i])))}
 body(o,yaw,hip,lean,side,twist,dx=0,dy=0){const k=this.H/1.9,Y=rot([0,0,1],yaw),X=[1,0,0],Yy=[0,1,0];this.Y=Y;this.o=o;this.k=k
  this.L[0]=mm(mm(Y,rot(X,lean*.35)),rot(Yy,side*.4));const s=mm(mm(rot([0,0,1],twist/5),rot(X,lean*.13)),rot(Yy,side*.12));for(let i=1;i<6;i++)this.L[i]=s
  this.root=V();this.fk();const m=mul(add(this.p('upperleg01.L'),this.p('upperleg01.R')),.5),g=add(o,mv(Y,[dx,dy,hip*k]));this.root=sub(g,m);this.fk()}
 w(v){return add(this.o,mv(this.Y,v))} d(v){return mv(this.Y,v)}
 look(d){const b=mm(frame(d,[0,0,1]),tr(frame([0,-1,0],[0,0,1]))),i=this.ix.neck01,R0=this.R[i];let v=rotvec(mm(tr(R0),b));const a=len(v);if(a>1.3)v=mul(v,1.3/a);this.sw('neck02',mm(R0,fromvec(mul(v,.45))));this.sw('head',mm(R0,fromvec(v)))}
 limb(a,b,e,T,hint){const S=this.p(a),H=x=>this.h[this.ix[x]],L1=len(sub(H(b),H(a))),L2=len(sub(H(e),H(b)));let d=sub(T,S),D=len(d);const mx=(L1+L2)*.995,mn=Math.abs(L1-L2)*1.05+.02;if(D>mx){T=mad(S,d,mx/D);D=mx}if(D<mn){T=mad(S,nrm(d),mn);D=mn}
  const u=nrm(sub(T,S)),x=(L1*L1-L2*L2+D*D)/(2*D),h=Math.sqrt(Math.max(0,L1*L1-x*x)),n=nrm(mad(hint,u,-dot(hint,u)));return[S,add(mad(S,u,x),mul(n,h)),T]}
 arm(s,w,elbow,hand,palm){const k=s=='L'?1:-1,q=x=>x+'.'+s,H=x=>this.h[this.ix[x]];const c=this.r('spine01'),S0=this.p(q('upperarm01')),d=nrm(sub(w,S0)),shr=Math.max(0,dot(d,mv(c,[0,0,1])))*.55,pro=Math.max(0,dot(d,mv(c,[0,-1,0])))*.22
  this.L[this.ix[q('clavicle')]]=mm(rot([0,0,1],-k*pro),rot([0,1,0],-k*shr*.55));this.L[this.ix[q('shoulder01')]]=rot([0,1,0],-k*shr*.45);this.fk(this.ix[q('clavicle')])
  const a1=q('upperarm01'),b1=q('lowerarm01'),e=q('wrist'),[S,E,T]=this.limb(a1,b1,e,w,elbow);const r0=nrm(sub(H(b1),H(a1))),r1=nrm(sub(H(e),H(b1))),nr=nrm(cross(r0,r1)),d0=nrm(sub(E,S)),d1=nrm(sub(T,E));let nn=cross(d0,d1);nn=len(nn)>1e-3?nrm(nn):nrm(cross(d0,elbow))
  const Ru=mm(frame(d0,nn),tr(frame(r0,nr))),Rp=this.r(q('shoulder01')),sw=mm(between(mv(Rp,r0),d0),Rp),tw=dot(rotvec(mm(Ru,tr(sw))),d0);this.sw(a1,mm(rot(d0,tw*.5),sw));this.sw(q('upperarm02'),Ru)
  const Rl=mm(frame(d1,nn),tr(frame(r1,nr))),f0=nrm(sub(H(q('finger3-1')),H(e))),Rh=mm(frame(hand,palm),tr(frame(f0,this.palm[s]))),Q=mm(between(mv(Rh,r1),d1),Rh),a=dot(rotvec(mm(Q,tr(Rl))),d1);this.sw(b1,mm(rot(d1,a*.35),Rl));this.sw(q('lowerarm02'),mm(rot(d1,a*.8),Rl));this.sw(e,Rh)}
 fingers(s,A_,spread){for(let f=1;f<6;f++){const ax=this.flex[s][f-1],[a1,a2,a3]=A_[f-1],sp=[0,0,-1,0,.6,1.2][f]*-spread*(s=='L'?1:-1),i=this.ix[`finger${f}-1.${s}`];this.L[i]=mm(rot(this.palm[s],sp),rot(ax,a1));this.L[i+1]=rot(ax,a2);this.L[i+2]=rot(ax,a3)}this.fk(this.ix['wrist.'+s])}
 leg(s,ank,knee,toe,pitch){const q=x=>x+'.'+s,H=x=>this.h[this.ix[x]],a=q('upperleg01'),b=q('lowerleg01'),e=q('foot'),[S,E,T]=this.limb(a,b,e,ank,knee),f=[0,-1,0],r0=nrm(sub(H(b),H(a))),r1=nrm(sub(H(e),H(b))),kk=nrm(knee);this.sw(a,mm(frame(nrm(sub(E,S)),kk),tr(frame(r0,f))));this.sw(b,mm(frame(nrm(sub(T,E)),kk),tr(frame(r1,f))))
  const t=nrm([toe[0],toe[1],0]);this.sw(e,mm(rot(cross(t,[0,0,1]),pitch),mm(frame(t,[0,0,1]),tr(frame(f,[0,0,1])))));if(pitch<-.05){const i=this.ix[q('toe3-1')];this.L[i]=rot([1,0,0],-pitch*.75);this.fk(i)}else{const i=this.ix[q('toe3-1')];this.L[i]=I3();this.fk(i)}}
 // apoya la mano en la pelota: n = de la palma a la pelota, f = dirección de los dedos
 hold(s,c,n,f,elbow,g='a'){n=nrm(n);f=nrm(mad(f,n,-dot(f,n)));const L=this['Lh'+s],k=mad(c,n,-(.1205+.024)),w=mad(mad(k,f,-L*.8),n,-.010);this.arm(s,w,elbow,f,n);this.fingers(s,this.g[g+s].map(([a,b])=>[a,b,b*.6]),this.g.sp[g])}
 matrices(){const m=this.m;for(let i=0;i<this.n;i++){const R=this.R[i],t=sub(this.P[i],mv(R,this.h[i])),o=i*16;m[o]=R[0];m[o+1]=R[3];m[o+2]=R[6];m[o+3]=0;m[o+4]=R[1];m[o+5]=R[4];m[o+6]=R[7];m[o+7]=0;m[o+8]=R[2];m[o+9]=R[5];m[o+10]=R[8];m[o+11]=0;m[o+12]=t[0];m[o+13]=t[1];m[o+14]=t[2];m[o+15]=1}return m}
}
const curl=(c,sp=.12)=>({c:[c*.6,c,c,c*1.1,c*1.2].map((x,i)=>i?[x,x*1.1,x*.7]:[x*.35,x*.8,x*.9]),sp})
export const DEDOS={suelto:curl(.42,.05),abierto:curl(.16,.16),garra:curl(.28,.18),puno:curl(1.35,0),muneca:curl(.22,.12),aro:{c:[[.3,.5,.4],[.95,1.25,.8],[.95,1.25,.8],[.95,1.25,.8],[.95,1.25,.8]],sp:.03}}
// ---------- malla
const geoms={}
function geom(k,n){const id=k+n;if(geoms[id])return geoms[id];const M=A[k+'.json'].m.mesh[n],p=vista(k,n+'.p'),nn=vista(k,n+'.n'),c=M.n,P=new Float32Array(c*3),N=new Int8Array(c*4);N.set(nn);for(let i=0;i<c;i++)for(let j=0;j<3;j++)P[i*3+j]=M.lo[j]+(M.hi[j]-M.lo[j])*p[i*4+j]/65535
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('normal',new THREE.BufferAttribute(N,4,true));g.setAttribute('skinIndex',new THREE.BufferAttribute(vista(k,n+'.j').slice(),4));g.setAttribute('skinWeight',new THREE.BufferAttribute(vista(k,n+'.w').slice(),4,true));const u=vista(k,n+'.u');if(u)g.setAttribute('uv',new THREE.BufferAttribute(u.slice(),2,true));const co=vista(k,n+'.c');if(co)g.setAttribute('color',new THREE.BufferAttribute(co.slice(),4,true));g.setIndex(new THREE.BufferAttribute(vista(k,n+'.i').slice(),1));return geoms[id]=g}
class Esq extends THREE.Skeleton{constructor(rig){super(Array.from({length:rig.n},()=>new THREE.Bone()),Array.from({length:rig.n},()=>new THREE.Matrix4()));this.rig=rig;this.computeBoneTexture()}update(){this.boneMatrices.set(this.rig.m);if(this.boneTexture)this.boneTexture.needsUpdate=true}}
let det={};function detalle(){if(det.p)return det;const mk=(S,f)=>{const h=new Float32Array(S*S);f(h,S);const c=document.createElement('canvas');c.width=c.height=S;const x=c.getContext('2d'),d=x.createImageData(S,S);for(let j=0;j<S;j++)for(let i=0;i<S;i++){const g=(a,b)=>h[((b+S)%S)*S+(a+S)%S],dx=(g(i+1,j)-g(i-1,j)),dy=(g(i,j+1)-g(i,j-1)),l=1/Math.hypot(dx,dy,1),o=(j*S+i)*4;d.data[o]=(-dx*l*.5+.5)*255;d.data[o+1]=(dy*l*.5+.5)*255;d.data[o+2]=(l*.5+.5)*255;d.data[o+3]=255}x.putImageData(d,0,0);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return t}
 const R=rng(5);det.p=mk(256,(h,S)=>{const P=Array.from({length:620},()=>[R()*S,R()*S]);for(let j=0;j<S;j++)for(let i=0;i<S;i++){let a=99,b=99;for(const p of P){let x=Math.abs(p[0]-i),y=Math.abs(p[1]-j);x=Math.min(x,S-x);y=Math.min(y,S-y);const q=x*x+y*y;if(q<a){b=a;a=q}else if(q<b)b=q}h[j*S+i]=Math.min(3,Math.sqrt(b)-Math.sqrt(a))*.34}})
 det.t=mk(64,(h,S)=>{for(let j=0;j<S;j++)for(let i=0;i<S;i++){const x=(i%16)-8,y=((j+((i>>4)&1)*8)%16)-8;h[j*S+i]=Math.min(1,Math.hypot(x,y)/4.2)*1.1}});return det}
export function camisetaTex(o){const S=1024,c=document.createElement('canvas');c.width=S;c.height=S;const x=c.getContext('2d'),k=S/.5;x.fillStyle=o.jersey;x.fillRect(0,0,S,S);const zn=o.zn,K=o.k,Y=z=>S-(z-.75)*S;x.textAlign='center';x.textBaseline='middle';x.lineJoin='round'
 const t=(s,px,py,sz,sx)=>{x.save();x.translate(px,py);x.scale(.5*sx,1);x.font=`900 ${sz}px BS`;x.strokeStyle=o.sombra;x.lineWidth=5;x.strokeText(s,0,0);x.fillStyle=o.tinta;x.fillText(s,0,0);x.restore()};const w=o.word||'';t(w,S*.25,Y(zn-.165*K),w.length>6?78:96,1);t(String(o.num),S*.25,Y(zn-.335*K),235,1);t(String(o.num),S*.75,Y(zn-.27*K),310,1)
 const T=new THREE.CanvasTexture(c);T.colorSpace=THREE.SRGBColorSpace;T.anisotropy=8;return T}
const inj=(m,f)=>{m.onBeforeCompile=f;m.customProgramCacheKey=()=>f.toString();return m}
export class Cuerpo{
 constructor(key,tex,o={}){const J=A[key+'.json'].m;this.key=key;this.rig=new Rig(J.skel);this.g=new THREE.Group();const D=detalle(),K={...J.K,...o};this.K=K;this.pov={value:0};const E=new Esq(this.rig);this.E=E;this.parts={}
  const mesh=(n,m,cast=true)=>{const s=new THREE.SkinnedMesh(geom(key,n),m);s.bind(E,new THREE.Matrix4());s.frustumCulled=false;s.castShadow=cast;s.receiveShadow=true;this.g.add(s);this.parts[n]=s;return s}
  const pov=this.pov,piel=new THREE.MeshPhysicalMaterial({map:tex,roughness:.5,normalMap:D.p,normalScale:new THREE.Vector2(.14,.14),specularIntensity:.75,sheen:.25,sheenRoughness:.5,sheenColor:new THREE.Color('#ff9a70'),vertexColors:false});piel.color.set(o.tinte||'#fff');this.sudor={value:.2}
  inj(piel,s=>{s.uniforms.uPov=pov;s.uniforms.uSu=this.sudor;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 color;varying vec4 vC;').replace('#include <uv_vertex>','#include <uv_vertex>\nvC=color;');s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float uPov,uSu;varying vec4 vC;').replace('#include <clipping_planes_fragment>','if(uPov>.5&&vC.r>.05)discard;').replace('texture2D( normalMap, vNormalMapUv )','texture2D( normalMap, vNormalMapUv*26. )').replace('#include <roughnessmap_fragment>','float roughnessFactor=roughness-uSu*.16;roughnessFactor+=.07*vC.g;')
   s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nreflectedLight.directDiffuse*=vec3(1.06,.97,.94);reflectedLight.indirectDiffuse*=vec3(1.05,.98,.96);')});mesh('piel',piel);this.piel=piel
  const tela=(uv,mapa)=>{const m=new THREE.MeshPhysicalMaterial({map:mapa,roughness:.82,sheen:.5,sheenRoughness:.5,sheenColor:new THREE.Color(K.jersey).lerp(new THREE.Color('#fff'),.4).multiplyScalar(.35),normalMap:D.t,normalScale:new THREE.Vector2(.35,.35),side:THREE.DoubleSide});const tr_={value:new THREE.Color(K.trim)},ti=this.t={value:0};m.userData.tr=tr_;m.userData.ci={value:-1}
   inj(m,s=>{s.uniforms.uTr=tr_;s.uniforms.uCi=m.userData.ci;s.uniforms.uPov=pov;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 color;varying float vB;').replace('#include <uv_vertex>','#include <uv_vertex>\nvB=color.r*.08;');s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uTr;uniform float uCi;varying float vB;').replace('#include <map_fragment>',`#include <map_fragment>
    
#ifdef USE_MAP
if(vMapUv.y<uCi)discard;
#endif
float fb=fwidth(vB)+.0006;float t1=1.-smoothstep(.021-fb,.021+fb,vB);float t2=smoothstep(.028-fb,.028+fb,vB)*(1.-smoothstep(.034-fb,.034+fb,vB));float bo=max(t1,t2);
#ifndef USE_MAP
bo*=1.-step(.70,vNormalMapUv.y);
#endif
diffuseColor.rgb=mix(diffuseColor.rgb,uTr,bo);if(!gl_FrontFacing)diffuseColor.rgb*=.45;`).replace('texture2D( normalMap, vNormalMapUv )','texture2D( normalMap, vNormalMapUv*vec2(70.,35.) )')});return m}
  const lum=new THREE.Color(K.jersey).getHSL({}).l;this.tex=camisetaTex({...K,zn:J.zn,k:J.k,tinta:K.trim,sombra:lum>.5?'#d9ccb0':'#07282c'});mesh('jersey',tela(0,this.tex)).material.userData.ci.value=J.skel.h[J.skel.names.indexOf('upperleg01.L')][2]+.083*J.k-.75;mesh('shorts',tela(0,null)).material.color.set(K.jersey)
  mesh('calzado',inj(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.68}),s=>{s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','diffuseColor.rgb*=pow(vColor.rgb,vec3(2.2));')}));const ojo=new THREE.MeshPhysicalMaterial({map:ojoTex(K.iris),roughness:.15,clearcoat:1,clearcoatRoughness:.04});const oj=mesh('ojos',ojo,false);const pe=mesh('pestanas',new THREE.MeshBasicMaterial({color:'#0a0605',transparent:true,opacity:.7,side:THREE.DoubleSide}),false)
  this.cabeza=[oj,pe];const mp=J.mesh.pelo;this.pelo(o.pelo||mp.tipo,o.colPelo||mp.col,mesh)}
 pelo(tipo,col,mesh){for(const q of this.capas||[]){this.g.remove(q);this.cabeza.splice(this.cabeza.indexOf(q),1)}this.capas=[];const [n,h,den,riz]={rapado:[4,.0045,190,0],corto:[8,.014,150,.15],rulos:[13,.036,62,1],afro:[16,.058,70,1]}[tipo]||[0];const E=this.E
  for(let i=0;i<n;i++){const u=(i+1)/n,m=new THREE.MeshStandardMaterial({color:new THREE.Color(col).multiplyScalar(.55+.9*u),roughness:.62,side:THREE.DoubleSide});inj(m,s=>{s.uniforms.uH={value:h*u};s.uniforms.uU={value:u};s.uniforms.uD={value:den};s.uniforms.uZ={value:riz};s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 color;varying float vW;varying vec3 vP;uniform float uH;').replace('#include <begin_vertex>','vec3 transformed=position+normalize(normal)*uH*smoothstep(.0,.8,color.r);vW=color.r;vP=position;')
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nvarying float vW;varying vec3 vP;uniform float uU,uD,uZ;float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`).replace('#include <clipping_planes_fragment>','float nz=n3(vP*uD*11.)*.62+n3(vP*uD*(2.6+uZ))*.38;if(nz<mix(.16,.62-.1*uZ,uU)+(1.-smoothstep(.0,.9,vW))*.85*sqrt(uU))discard;')});m.customProgramCacheKey=()=>'pelo';const s=mesh('pelo',m,i==n-1);this.capas.push(s);this.cabeza.push(s)}}
 pinta(){this.rig.matrices();for(const c of this.cabeza)c.visible=this.pov.value<.5}
}
const ojos={};function ojoTex(c='#4a2c17'){if(ojos[c])return ojos[c];const k=document.createElement('canvas');k.width=256;k.height=4;const x=k.getContext('2d'),g=x.createLinearGradient(0,0,256,0);[[0,'#040303'],[.155,'#040303'],[.175,c],[.33,'#1d120b'],[.37,'#1a120e'],[.42,'#d6ccc2'],[1,'#b99b8b']].forEach(([a,b])=>g.addColorStop(a,b));x.fillStyle=g;x.fillRect(0,0,256,4);const t=new THREE.CanvasTexture(k);t.colorSpace=THREE.SRGBColorSpace;return ojos[c]=t}
// ---------- actor: pies que apoyan, resortes en manos y torso
export class Actor{
 constructor(c){this.c=c;this.r=c.rig;this.pos=V();this.vel=V();this.yaw=0;this.z=0;this.vz=0;this.hip=new Spring(.96,3.2);this.lean=new Spring(.08,3);this.side=new Spring(0,3);this.twist=new Spring(0,3);this.mira=new Spring([1,0,0],4.5);this.ha={};this.reset([-6,0],0);this.t=Math.random()*9;this.obj={hip:.96,lean:.08,side:0,twist:0};this.manos={L:null,R:null};this.agarre=null}
 reset(p,yaw){this.pos=[p[0],p[1],0];this.vel=V();this.z=this.vz=0;this.yaw=yaw;this.pie={};for(const s of 'LR')this.pie[s]={p:this.casa(s),de:null,a:0,t:1,yaw,alto:0};this.ha={};this.caida=0;this.paso=null}
 casa(s,w=.17,f=-.04){const k=s=='L'?1:-1,Y=rot([0,0,1],this.yaw);return add(this.pos,mv(Y,[k*(this.abre||w),f+(s=='L'?-.05:.05),0]))}
 mano(s,w,elbow,f,n,dedos=DEDOS.suelto,vel=7){this.manos[s]={w,elbow,f,n,dedos,vel}}
 update(dt,o={}){this.t+=dt;const O=this.obj,sp=Math.hypot(this.vel[0],this.vel[1]),aire=this.z>.015
  // pies
  const Y=rot([0,0,1],this.yaw),other={L:'R',R:'L'}
  if(aire){for(const s of 'LR'){const f=this.pie[s],k=s=='L'?1:-1,d=this.w([k*.13,.06+(o.cuelga||0)*.25,0]);f.p=[d[0],d[1],0];f.t=1;f.yaw=this.yaw;f.alto=this.z-.02}}
  else for(const s of 'LR'){const f=this.pie[s];if(f.t<1){f.t=Math.min(1,f.t+dt/f.dur);const lead=mad(this.casa(s),this.vel,.10);f.a=f.a?lerp(f.a,lead,.25):lead;const e=smooth(0,1,f.t);f.p=lerp(f.de,f.a,e);f.alto=Math.sin(Math.PI*f.t)*f.h;f.yaw+=(this.yaw-f.yaw)*Math.min(1,dt*12);if(f.t>=1){f.alto=0;this.alPisar?.(s,sp,f.p)}}
   else{f.alto=Math.max(0,f.alto-dt*2);const c=mad(this.casa(s),this.vel,.09),d=Math.hypot(c[0]-f.p[0],c[1]-f.p[1]),dy=Math.abs(Math.atan2(Math.sin(this.yaw-f.yaw),Math.cos(this.yaw-f.yaw)));const g=this.pie[other[s]];if((d>.13+.05*sp||dy>.5)&&g.t>=(sp>2.2?.55:1)&&!(g.t<1&&g.t<.55)){f.de=f.p.slice();f.a=null;f.t=0;f.dur=clamp(.30-.035*sp,.17,.30);f.h=.05+.035*sp}}}
  const prev={};if(this.listo)for(const s of 'LR')prev[s]=mv(tr(this.r.Y),sub(this.r.p('wrist.'+s),this.r.o));const resp=Math.sin(this.t*1.7)*.006;this.hip.to(O.hip,dt);this.lean.to(O.lean+clamp((this.vel[0]*Math.sin(this.yaw)-this.vel[1]*Math.cos(this.yaw))*.035,-.12,.18),dt);this.side.to(O.side,dt);this.twist.to(O.twist,dt)
  const R=this.r,base=[this.pos[0],this.pos[1],0],bob=aire?0:-.012*sp*Math.abs(Math.sin(this.t*7));let hip=this.hip.x+resp+bob+this.z/(R.H/1.9);R.body(base,this.yaw,hip,this.lean.x,this.side.x,this.twist.x,0,this.lean.x*.10)
  for(const s of 'LR'){const f=this.pie[s],k=s=='L'?1:-1,yy=f.yaw+k*.26,toe=[Math.sin(yy),-Math.cos(yy),0];const pitch=aire?-.85:f.t<1?-.55*Math.sin(Math.PI*Math.min(1,f.t*1.2)):0;const flex=aire?(o.recoge||0)*(s=='L'?.30:.16):0;R.leg(s,add(f.p,[0,0,.085*R.k+f.alto+flex]),add(toe,[0,0,.05]),toe,pitch)}
  if(this.dirMira)R.look(nrm(this.mira.to(this.dirMira,dt)))
  for(const s of 'LR'){const m=this.manos[s];if(!m)continue;let h=this.ha[s];const loc=v=>mv(tr(R.Y),sub(v,R.o)),ld=v=>mv(tr(R.Y),v);if(m.hold){this.ha[s]=null;R.hold(s,m.hold,m.n,m.f,m.elbow,m.g);continue}
   const tw=loc(m.w);if(!h){const i=R.ix['wrist.'+s];h=this.ha[s]={w:new Spring(this.listo?prev[s]||loc(R.P[i]):tw,m.vel),e:new Spring(ld(m.elbow),5),f:new Spring(ld(m.f),6),n:new Spring(ld(m.n),6),d:m.dedos.c.map(x=>x.slice()),sp:m.dedos.sp}}
   const w=h.w.to(tw,dt,m.vel),e=h.e.to(ld(m.elbow),dt),f=h.f.to(ld(m.f),dt),n=h.n.to(ld(m.n),dt),q=1-Math.exp(-dt*14);h.sp+=(m.dedos.sp-h.sp)*q;h.d.forEach((a,i)=>a.forEach((_,j)=>a[j]+=(m.dedos.c[i][j]-a[j])*q));R.arm(s,add(R.o,mv(R.Y,w)),mv(R.Y,e),mv(R.Y,f),mv(R.Y,n));R.fingers(s,h.d,h.sp)}
  this.listo=true;this.c.pinta()}
 w(v){return add([this.pos[0],this.pos[1],0],mv(rot([0,0,1],this.yaw),v))} d(v){return mv(rot([0,0,1],this.yaw),v)}
 palma(s){return add(this.r.p('wrist.'+s),mv(this.r.r('wrist.'+s),mul(sub(this.r.h[this.r.ix['finger3-1.'+s]],this.r.h[this.r.ix['wrist.'+s]]),1.05)))}
}
